import type { ClientMsg, ServerMsg } from '../core/hub.ts';
export type Net = { send: (m: ClientMsg) => void };
export type Connect = (on: (m: ServerMsg) => void, status: (up: boolean) => void, hello: () => ClientMsg) => Net;

/** ต่อ hub ผ่าน WebSocket และต่อใหม่เองเมื่อหลุด */
export const connectWs: Connect = (on, status, hello) => {
  let ws: WebSocket, stop = false;
  const open = () => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { ws.send(JSON.stringify(hello())); status(true); };
    ws.onmessage = (e) => { const m: ServerMsg = JSON.parse(e.data); if (m.t === 'error' && m.fatal) stop = true; on(m); };
    ws.onclose = (e) => { if (e.code === 4000) return location.reload(); if (!stop) { status(false); setTimeout(open, 1500); } };
  };
  open();
  return { send: (m) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); } };
};
