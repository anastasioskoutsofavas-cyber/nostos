import { SHEET, WORN } from "../live/wear.ts";

/**
 * Runs before the page is first seen: puts the kept look on, as it was worked out on another page, and remembers what is
 * pressed before the pieces have come to life.
 */
export const headScript = (version: string) => `(function(d,r){r.dataset.js="";try{var w=JSON.parse(localStorage.getItem(${JSON.stringify(WORN)}));
if(w&&w.v===${JSON.stringify(version)}){r.dataset.theme=w.theme==="dark"?"dark":"light";var s=d.createElement("style");s.id=${JSON.stringify(SHEET)};s.textContent=w.css;d.head.append(s)}}catch(e){}
addEventListener("click",function(e){if(e.target.closest&&e.target.closest("[data-live]:not([data-on])"))window.nostosEarly=e.target},true)})(document,document.documentElement)`.replaceAll("\n", "");
