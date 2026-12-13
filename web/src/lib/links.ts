/**
 * Links to services on the laptop, built in the browser so they work over both
 * the LAN address and the Tailscale name. In dev the page is on localhost, where
 * those services do not run, so dev links use the laptop's name.
 */
const host = import.meta.env.DEV ? 'homelab' : window.location.hostname

export const n8nUrl = (path = '/home/workflows') => `http://${host}:5678${path}`
export const openWebUiUrl = `http://${host}:3000`
