/* What each app can do only as administrator (Windows), read from each app's own code. aGoldenHub shows it above
 * "Turn it on" in the Run as administrator pop-up. An app that isn't listed here gains nothing from it: its card has no
 * switch, only "Nothing gained from admin!". */
"use strict";
module.exports = {
  "agoldencapture": [
    "Scrolling capture on windows of programs that run as administrator (Windows blocks the scrolling it sends them otherwise)",
    "Sorting captures by program: a program that runs as administrator gets its full name (otherwise its file name)"
  ],
  "agoldenstorage": [
    "Fast drive reading: a whole NTFS drive's file table is read directly (a whole drive in seconds), for Space and Find",
    "Cleaning Windows' temporary files, Windows Update downloads, the Delivery Optimization cache, the full memory dump (MEMORY.DMP), NVIDIA driver installer leftovers and Windows' old setup logs",
    "Reading the folders only administrators can open, so Space counts them too"
  ],
  "agoldendiagnose": [
    "Turning crash dumps on or off for a game without Windows asking each time",
    "The check's drive health (wear, temperature, errors) and the network card fixes without Windows asking each time"
  ]
};
