// settings.js — tiny user settings stored in this browser.
// LOW-DATA MODE: many students study on limited mobile data. When ON, YouTube videos and
// thumbnails load only on tap, and the 3D lab renders at lower resolution (less battery/GPU).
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
