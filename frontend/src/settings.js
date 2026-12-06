// settings.js — tiny user settings stored in this browser.
// LOW-DATA MODE: many students study on limited mobile data. When ON, the 3D lab renders at
// lower resolution (less data, battery and GPU).
// FLOW: header toggle -> setLowData() -> 'vidya:lowdata' event -> components re-read isLowData().
const KEY = 'vidya.lowdata.v1'

export function isLowData() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setLowData(on) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('vidya:lowdata'))
}
