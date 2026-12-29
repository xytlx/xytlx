'use strict'
importScripts('core.js')

// A short-lived ticket keeps the selected address out of extension page URLs and history.
const pending = new Map()
chrome.action.onClicked.addListener(async tab => {
  let address = ''
  try { address = Petrel.key(tab.url) } catch { /* Unsupported page, offer manual entry. */ }
  const ticket = crypto.randomUUID()
  pending.set(ticket,address)
  setTimeout(()=>pending.delete(ticket),20000)
  try {
    await chrome.tabs.create({url:chrome.runtime.getURL('index.html#'+ticket)})
  } catch { pending.delete(ticket) }
})
chrome.runtime.onMessage.addListener((ticket,sender,reply)=>{
  if (typeof ticket !== 'string' || sender.id !== chrome.runtime.id ||
      sender.url !== chrome.runtime.getURL('index.html#'+ticket)) return
  reply(pending.get(ticket) || '')
  pending.delete(ticket)
})
