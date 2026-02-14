// ==UserScript==
// @name         Torn Chain Watcher - v2.17
// @namespace    http://tampermonkey.net/
// @version      2.17
// @description  Hard-reset on Nag logic. Persistent settings. 20s Interval.
// @author       Cascade__ [3945447]
// @match        https://www.torn.com/*
// @grant        none
// ==/UserScript==

/* Author: Cascade__ [3945447]
   Notice: Amateur code, written for fun. No guarantees, ad hoc support, but no liability. Use at your own risk. ❤️
   Compliance: Torn Terms of Service Compliant (Active Window Only).
*/

(function() {
    'use strict';

    // ==========================================
    // 1. SETTINGS & PERSISTENCE
    // ==========================================
    const NAG_SECONDS = 60;
    const NAG_INTERVAL = 20000; // 20 SECONDS

    let isEnabled = localStorage.getItem('chainWatcherEnabled') === 'true'; //
    let ALERT_SECONDS = parseInt(localStorage.getItem('chainWatcherAlertTime')) || 270; //
    // ==========================================

    let nagTimer = null;
    let hasSentInitialAlert = false;
    let lastKnownTime = "---";

    function playBeep(freq, dur) {
        if (!isEnabled || document.hidden) return;
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            gain.gain.setValueAtTime(0.05, ctx.currentTime);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(); osc.stop(ctx.currentTime + (dur / 1000));
        } catch(e) {}
    }

    function redFlash() {
        if (!isEnabled || document.hidden) return;
        const flash = document.createElement('div');
        flash.style = "position:fixed; top:0; left:0; width:100vw; height:100vh; background-color:rgba(255,0,0,0.5); z-index:999999; pointer-events:none;";
        document.body.appendChild(flash);
        setTimeout(() => flash.remove(), 600);
    }

    function formatTime(sec) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    // UI CONSTRUCTION
    const container = document.createElement('div');
    container.style = "position:fixed; top:5px; left:185px; height:24px; display:flex; align-items:center; z-index:100000; font-family: 'Segoe UI', Arial, sans-serif; font-size:11px; font-weight:900; text-transform:uppercase; color:#fff;";

    const mainBox = document.createElement('div');
    mainBox.style = "background:rgba(0,0,0,0.6); border:1px solid #ff4444; border-radius:5px; padding:0 10px; height:100%; display:flex; align-items:center; justify-content:center; cursor:pointer; margin-right:5px; min-width:165px; box-sizing:border-box;";

    const btnStyle = "background:#000; border:1px solid #333; border-radius:4px; width:26px; height:100%; display:flex; align-items:center; justify-content:center; cursor:pointer; user-select:none; font-size:16px; margin-left:2px;";
    const minusBtn = document.createElement('div');
    minusBtn.style = btnStyle; minusBtn.innerText = "-";
    const plusBtn = document.createElement('div');
    plusBtn.style = btnStyle; plusBtn.innerText = "+";

    container.appendChild(mainBox);
    container.appendChild(minusBtn);
    container.appendChild(plusBtn);
    document.body.appendChild(container);

    function updateUI(displayTime) {
        const color = isEnabled ? "#7cfc00" : "#ff4444";
        const statusText = isEnabled ? "ON" : "OFF";
        mainBox.style.borderColor = color;
        mainBox.innerHTML = `⛓️ <span style="color:#fff;">${displayTime}</span> <span style="color:${color}; margin:0 8px;">${statusText}</span> <span style="color:#aaa;">[${formatTime(ALERT_SECONDS)}]</span>`;
    }

    function stopNagging() {
        if (nagTimer) {
            clearInterval(nagTimer);
            nagTimer = null;
        }
    }

    mainBox.onclick = () => {
        isEnabled = !isEnabled;
        localStorage.setItem('chainWatcherEnabled', isEnabled); //
        if (!isEnabled) stopNagging();
        hasSentInitialAlert = false;
        updateUI(lastKnownTime);
    };

    minusBtn.onclick = (e) => {
        e.stopPropagation();
        if (ALERT_SECONDS > 10) ALERT_SECONDS -= 10;
        localStorage.setItem('chainWatcherAlertTime', ALERT_SECONDS); //
        hasSentInitialAlert = false;
        updateUI(lastKnownTime);
    };
    plusBtn.onclick = (e) => {
        e.stopPropagation();
        ALERT_SECONDS += 10;
        localStorage.setItem('chainWatcherAlertTime', ALERT_SECONDS); //
        hasSentInitialAlert = false;
        updateUI(lastKnownTime);
    };

    function parseTimeToSeconds(timeStr) {
        if (!timeStr || !timeStr.includes(':')) return null;
        const parts = timeStr.match(/\d+/g);
        if (!parts || parts.length < 2) return null;
        return (parseInt(parts[0]) * 60) + parseInt(parts[1]);
    }

    // MAIN LOOP
    setInterval(() => {
        if (document.hidden) { stopNagging(); return; }

        let foundTime = null;
        const factionBox = document.querySelector("[class*='faction-war']");
        const timerPattern = /\d{1,2}:\d{2}/;

        if (factionBox) {
             const possibleTimers = factionBox.querySelectorAll("div, span");
             for (let el of possibleTimers) {
                 if (timerPattern.test(el.innerText) && el.innerText.length < 6) {
                     foundTime = el.innerText.trim();
                     break;
                 }
             }
        }

        if (!foundTime) {
            const allElements = document.querySelectorAll("div, span");
            for (let el of allElements) {
                if (timerPattern.test(el.innerText) && el.innerText.length < 6) {
                    if (el.closest("[class*='chain']") || el.closest("[class*='war']")) {
                        foundTime = el.innerText.trim();
                        break;
                    }
                }
            }
        }

        lastKnownTime = foundTime || "---";
        const totalSeconds = parseTimeToSeconds(lastKnownTime);
        updateUI(lastKnownTime);

        // REBUILT NAG LOGIC
        if (isEnabled && totalSeconds !== null) {
            if (totalSeconds <= NAG_SECONDS) {
                if (!nagTimer) {
                    playBeep(660, 400); // Trigger immediate "Danger" beep
                    nagTimer = setInterval(() => {
                        playBeep(440, 300); // 20s recurring nag
                    }, NAG_INTERVAL);
                }
            } else if (totalSeconds <= ALERT_SECONDS) {
                stopNagging(); // Kill nag if we are back in the safe "Warning" zone
                if (!hasSentInitialAlert) {
                    redFlash();
                    playBeep(880, 200);
                    hasSentInitialAlert = true;
                }
            } else {
                // Fully safe zone
                stopNagging();
                hasSentInitialAlert = false;
            }
        } else {
            stopNagging();
        }
    }, 1000);
})();
