"use client";

import {
  drawAvatar,
  drawFlames,
  drawLighting,
  drawScene,
  drawShadow,
  drawWeather,
  follow,
  frameToCanvas,
  GM_LOOK,
  HEIGHT,
  poseAt,
  POSES,
  DIRECTIONS,
  SCENES,
  spawnPoint,
  step,
  tileAt,
  tileOf,
  TILE,
  walkerAt,
  walkTo,
  WIDTH,
  type AvatarLook,
  type Direction,
  type Pose,
  type Walker,
} from "@arcano/lobby";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { browserSupabase } from "@/lib/supabase/browser";
import { sendMessage } from "../chat/actions";
import { setLobbyState } from "./actions";
import { DiceTray } from "./DiceTray";
import { GmControls } from "./GmControls";
import {
  EMOTES,
  glyphOf,
  lobbyFromRow,
  mergeRecent,
  parseEmote,
  parsePosition,
  parseVisitor,
  PLAIN_LOOK,
  type EmoteKey,
  type LobbyNote,
  type LobbyRoll,
  type LobbyState,
  type Position,
  type Visitor,
} from "./model";
import { NoteBoard } from "./NoteBoard";
import { toNote, toRoll, type NoteRow, type RollRow } from "./queries";

export interface AvatarOption {
  readonly id: string;
  readonly name: string;
  readonly look: AvatarLook;
}

type Status = "conectando" | "ao-vivo" | "offline";
type Sprites = Record<Direction, Record<Pose, HTMLCanvasElement>>;

const SEND_EVERY = 0.08; // s entre posições enviadas
const BUBBLE_MS = 6000;
const EMOTE_MS = 2600;
const DICE_MS = 4500;

const lookKey = (l: AvatarLook) => JSON.stringify(l);
const seedOf = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) | 0, 7);

function makeSprites(look: AvatarLook): Sprites {
  const make = (w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  const out = {} as Sprites;
  for (const dir of DIRECTIONS) {
    out[dir] = {} as Record<Pose, HTMLCanvasElement>;
    for (const pose of POSES) out[dir][pose] = frameToCanvas(drawAvatar(look, dir, pose), make);
  }
  return out;
}

interface Popups {
  bubble?: { text: string; until: number };
  emote?: { glyph: string; until: number };
  dice?: { text: string; until: number };
}

/**
 * A sala da mesa: canvas em pixel art, presença e movimento pelo Realtime (canal privado só de
 * membros), balões da conversa da mesa, emotes, mural e bandeja de dados.
 */
/** Presença só depois de o canal entrar; um canal que saiu (troca de página, modo estrito) é ignorado. */
function trackIn(room: RealtimeChannel, payload: Record<string, unknown>) {
  if (room.state !== "joined") return;
  room.track(payload).catch(() => {});
}

export function LobbyRoom({
  campaignId,
  me,
  avatars,
  initialState,
  initialNotes,
  initialRolls,
  names,
  aside,
}: {
  campaignId: string;
  me: { userId: string; name: string; gm: boolean; canWrite: boolean };
  avatars: readonly AvatarOption[];
  initialState: LobbyState;
  initialNotes: readonly LobbyNote[];
  initialRolls: readonly LobbyRoll[];
  names: Readonly<Record<string, string>>;
  aside?: React.ReactNode;
}) {
  const [lobby, setLobby] = useState<LobbyState>(initialState);
  const [notes, setNotes] = useState<LobbyNote[]>(() => mergeRecent([], initialNotes, 40));
  const [rolls, setRolls] = useState<LobbyRoll[]>(() => mergeRecent([], initialRolls, 15));
  const [status, setStatus] = useState<Status>("conectando");
  const [visitors, setVisitors] = useState<ReadonlyMap<string, Visitor>>(new Map());
  const [popups, setPopups] = useState<ReadonlyMap<string, Popups>>(new Map());
  const [avatarId, setAvatarId] = useState<string>(
    () => avatars[0]?.id ?? (me.gm ? "mestre" : "simples"),
  );
  const [light, setLight] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [say, setSay] = useState("");
  const [sayError, setSayError] = useState<string | null>(null);
  const [saying, startSaying] = useTransition();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(zoomed);
  const tagRefs = useRef(new Map<string, HTMLDivElement>());
  const channelRef = useRef<RealtimeChannel | null>(null);
  const keys = useRef(new Set<string>());
  const walker = useRef<Walker | null>(null);
  const remote = useRef(new Map<string, { target: Position; shown: { x: number; y: number } }>());
  const lobbyRef = useRef(lobby);
  const lightRef = useRef(light);
  const visitorsRef = useRef(visitors);
  const sprites = useRef(new Map<string, Sprites>());
  const seenMessages = useRef(new Set<string>());

  lobbyRef.current = lobby;
  lightRef.current = light;
  zoomRef.current = zoomed;
  visitorsRef.current = visitors;

  // ---- tela estreita (celular): começa aproximado, seguindo o seu personagem
  useEffect(() => {
    if ((stageRef.current?.clientWidth ?? 1000) < 640) setZoomed(true);
  }, []);

  // ---- avatar escolhido (lembrado neste navegador)
  const storeKey = `sala:${campaignId}:avatar`;
  useEffect(() => {
    const saved = window.localStorage.getItem(storeKey);
    if (saved && (saved === "mestre" || saved === "simples" || avatars.some((a) => a.id === saved)))
      setAvatarId(saved);
    setLight(
      window.localStorage.getItem("sala:leve") === "1" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  }, [storeKey, avatars]);

  const mine = useMemo<Visitor>(() => {
    const chosen = avatars.find((a) => a.id === avatarId);
    const look = chosen?.look ?? (avatarId === "mestre" && me.gm ? GM_LOOK : PLAIN_LOOK);
    return {
      userId: me.userId,
      name: me.name,
      character: chosen?.name ?? null,
      gm: me.gm,
      look,
    };
  }, [avatarId, avatars, me]);
  const mineRef = useRef(mine);
  mineRef.current = mine;

  const popup = useCallback((userId: string, patch: Popups) => {
    setPopups((cur) => {
      const next = new Map(cur);
      next.set(userId, { ...cur.get(userId), ...patch });
      return next;
    });
  }, []);

  // limpa balões vencidos
  useEffect(() => {
    const t = window.setInterval(() => {
      const now = Date.now();
      setPopups((cur) => {
        let changed = false;
        const next = new Map<string, Popups>();
        for (const [id, p] of cur) {
          const kept: Popups = {};
          if (p.bubble && p.bubble.until > now) kept.bubble = p.bubble;
          if (p.emote && p.emote.until > now) kept.emote = p.emote;
          if (p.dice && p.dice.until > now) kept.dice = p.dice;
          if (Object.keys(kept).length !== Object.keys(p).length) changed = true;
          if (Object.keys(kept).length > 0) next.set(id, kept);
        }
        return changed ? next : cur;
      });
    }, 500);
    return () => window.clearInterval(t);
  }, []);

  // ---- posição inicial e troca de cenário
  const placeMe = useCallback(() => {
    const scene = SCENES[lobbyRef.current.scene];
    const taken = [...remote.current.values()].map((r) => tileOf(r.target.x, r.target.y));
    walker.current = walkerAt(spawnPoint(scene, taken, seedOf(me.userId)), "cima");
  }, [me.userId]);

  useEffect(() => {
    placeMe();
  }, [lobby.scene, placeMe]);

  const positionOf = (w: Walker): Position => ({
    userId: me.userId,
    x: Math.round(w.x * 10) / 10,
    y: Math.round(w.y * 10) / 10,
    dir: w.dir,
    moving: w.moving,
    sitting: w.sitting,
  });

  // ---- tempo real: presença e broadcast (canal privado) + mudanças do banco
  useEffect(() => {
    const supabase = browserSupabase();
    if (!supabase) {
      setStatus("offline");
      return;
    }
    let cancelled = false;
    const room = supabase.channel(`sala:${campaignId}`, {
      config: { private: true, presence: { key: me.userId }, broadcast: { self: false } },
    });
    channelRef.current = room;

    room
      .on("presence", { event: "sync" }, () => {
        const state = room.presenceState() as Record<string, unknown[]>;
        const next = new Map<string, Visitor>();
        for (const [key, metas] of Object.entries(state)) {
          const last = metas.at(-1) as Record<string, unknown> | undefined;
          const v = parseVisitor(last?.visitor);
          if (!v || v.userId !== key) continue;
          next.set(v.userId, v);
          const pos = parsePosition(last?.position);
          if (pos && pos.userId !== me.userId && !remote.current.has(pos.userId))
            remote.current.set(pos.userId, { target: pos, shown: { x: pos.x, y: pos.y } });
        }
        for (const id of remote.current.keys()) if (!next.has(id)) remote.current.delete(id);
        setVisitors(next);
      })
      .on("broadcast", { event: "pos" }, ({ payload }) => {
        const pos = parsePosition(payload);
        if (!pos || pos.userId === me.userId) return;
        const cur = remote.current.get(pos.userId);
        if (cur) cur.target = pos;
        else remote.current.set(pos.userId, { target: pos, shown: { x: pos.x, y: pos.y } });
      })
      .on("broadcast", { event: "emote" }, ({ payload }) => {
        const e = parseEmote(payload);
        if (e)
          popup(e.userId, { emote: { glyph: glyphOf(e.emote), until: Date.now() + EMOTE_MS } });
      });

    const db = supabase
      .channel(`sala-banco:${campaignId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "lobby_state",
          filter: `campaign_id=eq.${campaignId}`,
        },
        (p) => {
          const row = p.new as { scene?: unknown; time_of_day?: unknown; weather?: unknown };
          if (row && "scene" in row) setLobby(lobbyFromRow(row));
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "lobby_notes",
          filter: `campaign_id=eq.${campaignId}`,
        },
        (p) => setNotes((cur) => mergeRecent(cur, [toNote(p.new as NoteRow)], 40)),
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "lobby_notes" }, (p) => {
        const id = (p.old as Partial<NoteRow>).id;
        if (id) setNotes((cur) => cur.filter((n) => n.id !== id));
      })
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "lobby_rolls",
          filter: `campaign_id=eq.${campaignId}`,
        },
        (p) => {
          const r = toRoll(p.new as RollRow);
          setRolls((cur) => mergeRecent(cur, [r], 15));
          popup(r.authorId, { dice: { text: `🎲 ${r.total}`, until: Date.now() + DICE_MS } });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "campaign_messages",
          filter: `campaign_id=eq.${campaignId}`,
        },
        (p) => {
          const m = p.new as { id: string; author_id: string; body: string };
          if (seenMessages.current.has(m.id)) return;
          seenMessages.current.add(m.id);
          const text = m.body.length > 90 ? `${m.body.slice(0, 88)}…` : m.body;
          popup(m.author_id, { bubble: { text, until: Date.now() + BUBBLE_MS } });
        },
      );

    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      room.subscribe((s) => {
        if (cancelled) return;
        if (s === "SUBSCRIBED") {
          setStatus("ao-vivo");
          const w = walker.current;
          trackIn(room, { visitor: mineRef.current, position: w ? positionOf(w) : null });
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED")
          setStatus("offline");
      });
      db.subscribe();
    })();

    return () => {
      cancelled = true;
      channelRef.current = null;
      void supabase.removeChannel(room);
      void supabase.removeChannel(db);
    };
    // positionOf só lê refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId, me.userId, popup]);

  // avatar trocado: avisa os outros
  useEffect(() => {
    const room = channelRef.current;
    const w = walker.current;
    if (room && status === "ao-vivo")
      trackIn(room, { visitor: mine, position: w ? positionOf(w) : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, status]);

  // ---- teclado (só com a sala em foco, para não roubar as setas da página)
  const onKey = (down: boolean) => (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    const map: Record<string, string> = {
      arrowup: "u",
      w: "u",
      arrowdown: "d",
      s: "d",
      arrowleft: "l",
      a: "l",
      arrowright: "r",
      d: "r",
    };
    const dir = map[k];
    if (!dir) return;
    e.preventDefault();
    if (down) keys.current.add(dir);
    else keys.current.delete(dir);
  };

  // ---- laço de desenho
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const base = document.createElement("canvas");
    base.width = WIDTH;
    base.height = HEIGHT;
    const baseCtx = base.getContext("2d")!;
    let baseKey = "";
    let raf = 0;
    let last = performance.now();
    let sinceSend = 0;
    let sinceTrack = 0;
    let lastSent = "";
    let frameSkip = 0;
    let camX = 0;
    let camY = 0;
    let camReady = false;

    const spritesOf = (look: AvatarLook) => {
      const k = lookKey(look);
      let s = sprites.current.get(k);
      if (!s) {
        s = makeSprites(look);
        sprites.current.set(k, s);
      }
      return s;
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      const leve = lightRef.current;
      if (leve && ++frameSkip % 3 !== 0) return; // modo leve: ~20 quadros por segundo
      last = now;
      const t = now / 1000;
      const state = lobbyRef.current;
      const scene = SCENES[state.scene];

      // meu avatar
      const held = keys.current;
      const input = {
        dx: (held.has("r") ? 1 : 0) - (held.has("l") ? 1 : 0),
        dy: (held.has("d") ? 1 : 0) - (held.has("u") ? 1 : 0),
      };
      if (walker.current) walker.current = step(scene, walker.current, input, dt);
      const w = walker.current;

      // envia a posição quando muda
      sinceSend += dt;
      sinceTrack += dt;
      const room = channelRef.current;
      if (w && room) {
        const pos = positionOf(w);
        const sig = `${pos.x}|${pos.y}|${pos.dir}|${pos.moving}|${pos.sitting}`;
        if (sig !== lastSent && sinceSend >= SEND_EVERY) {
          void room.send({ type: "broadcast", event: "pos", payload: pos });
          lastSent = sig;
          sinceSend = 0;
          // parado: atualiza a presença, para quem entrar depois já ver no lugar certo
          if (!pos.moving && sinceTrack > 1) {
            trackIn(room, { visitor: mineRef.current, position: pos });
            sinceTrack = 0;
          }
        }
      }

      // outros avatares
      for (const r of remote.current.values()) r.shown = follow(r.shown, r.target, dt);

      // cena parada (refeita quando muda cenário, hora ou clima)
      const k = `${state.scene}|${state.time}|${state.weather}`;
      if (k !== baseKey) {
        drawScene(baseCtx, scene, state.time, state.weather);
        baseKey = k;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(base, 0, 0);
      drawFlames(ctx, scene, t);

      // avatares, de trás para frente
      const people: {
        id: string;
        x: number;
        y: number;
        dir: Direction;
        pose: Pose;
        look: AvatarLook;
      }[] = [];
      if (w)
        people.push({
          id: me.userId,
          x: w.x,
          y: w.y,
          dir: w.dir,
          pose: poseAt(w.moving, w.sitting, t),
          look: mineRef.current.look,
        });
      for (const [id, r] of remote.current) {
        const v = visitorsRef.current.get(id);
        if (!v) continue;
        people.push({
          id,
          x: r.shown.x,
          y: r.shown.y,
          dir: r.target.dir,
          pose: poseAt(r.target.moving, r.target.sitting, t),
          look: v.look,
        });
      }
      people.sort((a, b) => a.y - b.y);
      // câmera: aproximada, segue o seu personagem sem sair dos limites do mapa
      const stage = stageRef.current;
      const world = worldRef.current;
      const cw = stage?.clientWidth ?? WIDTH;
      const z = zoomRef.current ? Math.min(3.2, Math.max(1.6, 2.6 / (cw / WIDTH))) : 1;
      if (world) {
        if (z === 1) {
          world.style.transform = "";
          camReady = false;
        } else if (w) {
          const ch = cw * (HEIGHT / WIDTH);
          const k = cw / WIDTH;
          const tx = Math.min(0, Math.max(cw - cw * z, cw / 2 - w.x * k * z));
          const ty = Math.min(0, Math.max(ch - ch * z, ch / 2 - w.y * k * z));
          // primeiro quadro vai direto; depois, desliza (suaviza o tranco dos passos)
          const f = camReady ? Math.min(1, dt * 8) : 1;
          camX += (tx - camX) * f;
          camY += (ty - camY) * f;
          camReady = true;
          world.style.transform = `translate(${camX}px, ${camY}px) scale(${z})`;
        }
      }
      for (const p of people) {
        drawShadow(ctx, p.x, p.y);
        const img = spritesOf(p.look)[p.dir][p.pose];
        ctx.drawImage(img, Math.round(p.x - 8), Math.round(p.y - 22));
        const tag = tagRefs.current.get(p.id);
        if (tag) {
          tag.style.left = `${(p.x / WIDTH) * 100}%`;
          tag.style.top = `${((p.y - 23) / HEIGHT) * 100}%`;
          tag.style.zIndex = String(Math.round(p.y));
          tag.style.scale = String(1 / z); // nomes e balões ficam do mesmo tamanho com zoom
        }
      }

      if (!leve) {
        drawLighting(ctx, scene, state.time, state.weather, t);
        drawWeather(ctx, scene, state.weather, t);
      } else {
        drawLighting(ctx, scene, state.time, "limpo", 0);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.userId]);

  // ---- clique: anda até o tile; no mural, abre os bilhetes
  function onClick(e: React.MouseEvent<HTMLCanvasElement>) {
    stageRef.current?.focus();
    const rect = e.currentTarget.getBoundingClientRect();
    const tx = Math.floor((((e.clientX - rect.left) / rect.width) * WIDTH) / TILE);
    const ty = Math.floor((((e.clientY - rect.top) / rect.height) * HEIGHT) / TILE);
    const scene = SCENES[lobby.scene];
    if (tileAt(scene, tx, ty) === "N") setBoardOpen(true);
    if (walker.current) walker.current = walkTo(scene, walker.current, [tx, ty]);
  }

  function emote(key: EmoteKey) {
    popup(me.userId, { emote: { glyph: glyphOf(key), until: Date.now() + EMOTE_MS } });
    void channelRef.current?.send({
      type: "broadcast",
      event: "emote",
      payload: { userId: me.userId, emote: key },
    });
  }

  function speak(e: React.FormEvent) {
    e.preventDefault();
    const text = say;
    if (!text.trim() || saying) return;
    setSayError(null);
    startSaying(async () => {
      const r = await sendMessage(campaignId, text);
      if (!r.ok) {
        setSayError(r.error);
        return;
      }
      setSay("");
      if (!seenMessages.current.has(r.message.id)) {
        seenMessages.current.add(r.message.id);
        const body = r.message.body;
        popup(me.userId, {
          bubble: {
            text: body.length > 90 ? `${body.slice(0, 88)}…` : body,
            until: Date.now() + BUBBLE_MS,
          },
        });
      }
    });
  }

  function pickAvatar(id: string) {
    setAvatarId(id);
    window.localStorage.setItem(storeKey, id);
  }

  function toggleLight() {
    setLight((v) => {
      window.localStorage.setItem("sala:leve", v ? "0" : "1");
      return !v;
    });
  }

  // junta com o estado mais recente (várias trocas seguidas não se atropelam)
  async function changeLobby(patch: Partial<LobbyState>) {
    const prev = lobbyRef.current;
    const next = { ...prev, ...patch };
    lobbyRef.current = next;
    setLobby(next);
    const r = await setLobbyState(campaignId, next);
    if (!r.ok) {
      lobbyRef.current = prev;
      setLobby(prev);
    }
  }

  // quem aparece: a presença mais eu (antes de conectar)
  const everyone = new Map(visitors);
  everyone.set(me.userId, mine);
  const people = [...everyone.values()].sort(
    (a, b) => Number(b.gm) - Number(a.gm) || a.name.localeCompare(b.name),
  );
  const gmHere = people.some((p) => p.gm && p.userId !== me.userId);
  const scene = SCENES[lobby.scene];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="grid h-fit gap-3">
        <div
          ref={stageRef}
          tabIndex={0}
          onKeyDown={onKey(true)}
          onKeyUp={onKey(false)}
          onBlur={() => keys.current.clear()}
          aria-label={`Sala da mesa: ${scene.label}. Toque ou clique para andar; com a sala em foco, use WASD ou as setas.`}
          className="relative overflow-hidden rounded-xl border border-pergaminho/10 bg-black shadow-[0_20px_60px_-20px_rgb(0_0_0/0.8)] outline-none focus-visible:ring-2 focus-visible:ring-arcano-400"
        >
          <div ref={worldRef} className="origin-top-left">
            <canvas
              ref={canvasRef}
              width={WIDTH}
              height={HEIGHT}
              onClick={onClick}
              className="block w-full cursor-pointer [image-rendering:pixelated]"
            />
            <div className="pointer-events-none absolute inset-0">
              {people.map((p) => {
                const pop = popups.get(p.userId);
                return (
                  <div
                    key={p.userId}
                    ref={(el) => {
                      if (el) tagRefs.current.set(p.userId, el);
                      else tagRefs.current.delete(p.userId);
                    }}
                    className="absolute flex origin-bottom -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5"
                    style={{ left: "-100%", top: 0 }}
                  >
                    {pop?.bubble && (
                      <p className="mb-1 max-w-48 rounded-lg bg-white px-2 py-1 text-center text-xs leading-snug text-breu-950 shadow">
                        {pop.bubble.text}
                      </p>
                    )}
                    {pop?.emote && <span className="text-xl leading-none">{pop.emote.glyph}</span>}
                    {pop?.dice && (
                      <span className="rounded bg-breu-950/90 px-1.5 text-xs font-semibold text-amber-200">
                        {pop.dice.text}
                      </span>
                    )}
                    <span
                      className={`whitespace-nowrap rounded px-1 text-[10px] leading-tight ${
                        p.gm ? "bg-arcano-700/80 text-pergaminho" : "bg-black/55 text-pergaminho/90"
                      }`}
                    >
                      {p.userId === me.userId ? "Você" : p.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <span
            className="absolute right-2 top-2 flex items-center gap-1.5 rounded bg-black/60 px-2 py-0.5 text-[11px] text-pergaminho/80"
            aria-live="polite"
          >
            <span
              aria-hidden
              className={`size-2 rounded-full ${
                status === "ao-vivo"
                  ? "bg-emerald-400"
                  : status === "conectando"
                    ? "bg-amber-400"
                    : "bg-sangue-500"
              }`}
            />
            {status === "ao-vivo"
              ? "Ao vivo"
              : status === "conectando"
                ? "Conectando…"
                : "Sem conexão ao vivo"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {EMOTES.map((e) => (
            <button
              key={e.key}
              type="button"
              onClick={() => emote(e.key)}
              title={e.label}
              aria-label={e.label}
              className="press rounded-lg border border-pergaminho/10 bg-breu-900/70 px-2 py-1 text-lg hover:border-pergaminho/30"
            >
              {e.glyph}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-pressed={zoomed}
              className="press rounded-lg border border-pergaminho/10 px-2.5 py-1 text-xs text-pergaminho/70 hover:border-pergaminho/30"
            >
              {zoomed ? "Ver a sala toda" : "Aproximar"}
            </button>
            <label className="flex items-center gap-2 text-xs text-pergaminho/60">
              <input type="checkbox" checked={light} onChange={toggleLight} />
              Modo leve
            </label>
          </div>
        </div>

        {me.canWrite ? (
          <form onSubmit={speak} className="flex gap-2">
            <input
              value={say}
              onChange={(e) => setSay(e.target.value)}
              maxLength={2000}
              placeholder="Falar com a mesa (vai também para a conversa)"
              aria-label="Falar com a mesa"
              className="min-w-0 flex-1 rounded-lg border border-pergaminho/10 bg-breu-950 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={saying || !say.trim()}
              className="press rounded-md bg-arcano-500 text-breu-950 hover:bg-arcano-400 px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              Falar
            </button>
          </form>
        ) : (
          <p className="text-sm text-pergaminho/50">
            Observadores veem a sala, mas não falam nem rolam dados.
          </p>
        )}
        {sayError && (
          <p role="alert" className="text-sm text-sangue-300">
            {sayError}
          </p>
        )}
        {/* o texto muda com o tipo de ponteiro: toque no celular, mouse e teclado no computador */}
        <p className="text-xs text-pergaminho/40 pointer-coarse:hidden">
          Clique para andar até um lugar; com a sala em foco, use WASD ou as setas. Pare numa
          cadeira para sentar. Clique no mural para ler os bilhetes.
        </p>
        <p className="hidden text-xs text-pergaminho/40 pointer-coarse:block">
          Toque num lugar para andar até ele. Pare numa cadeira para sentar. Toque no mural para ler
          os bilhetes.
        </p>
      </div>

      <aside className="grid h-fit gap-4">
        <section className="rounded-xl border border-pergaminho/10 bg-breu-900/70 p-4">
          <h2 className="font-display text-base">Na sala agora ({people.length})</h2>
          {gmHere && <p className="mt-1 text-xs text-arcano-300">O mestre está aqui.</p>}
          <ul className="mt-2 grid gap-1 text-sm">
            {people.map((p) => (
              <li key={p.userId} className="flex items-center justify-between gap-2">
                <span className="truncate">
                  {p.userId === me.userId ? `${p.name} (você)` : p.name}
                  {p.character && <span className="text-pergaminho/50"> · {p.character}</span>}
                </span>
                {p.gm && <span className="text-xs text-arcano-300">mestre</span>}
              </li>
            ))}
          </ul>
          <label className="mt-3 grid gap-1 text-xs text-pergaminho/60">
            Entrar como
            <select
              value={avatarId}
              onChange={(e) => pickAvatar(e.target.value)}
              className="rounded-lg border border-pergaminho/10 bg-breu-950 px-2 py-1.5 text-sm text-pergaminho"
            >
              {avatars.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
              {me.gm && <option value="mestre">Mestre (manto)</option>}
              <option value="simples">Sem personagem</option>
            </select>
          </label>
          {avatars.length === 0 && (
            <p className="mt-2 text-xs text-pergaminho/50">
              Seu personagem aparece aqui com a aparência que você escolheu.{" "}
              <a href="/criar-personagem" className="text-arcano-300 underline underline-offset-2">
                Criar um personagem
              </a>
            </p>
          )}
        </section>

        {me.gm && <GmControls state={lobby} onChange={changeLobby} />}
        {aside}
        <DiceTray
          campaignId={campaignId}
          rolls={rolls}
          names={names}
          me={me.userId}
          canRoll={me.canWrite}
          onRolled={(r) => {
            setRolls((cur) => mergeRecent(cur, [r], 15));
            popup(me.userId, { dice: { text: `🎲 ${r.total}`, until: Date.now() + DICE_MS } });
          }}
        />
        <NoteBoard
          campaignId={campaignId}
          notes={notes}
          names={names}
          me={me.userId}
          gm={me.gm}
          canWrite={me.canWrite}
          open={boardOpen}
          onOpenChange={setBoardOpen}
          onAdded={(n) => setNotes((cur) => mergeRecent(cur, [n], 40))}
          onRemoved={(id) => setNotes((cur) => cur.filter((n) => n.id !== id))}
        />
      </aside>
    </div>
  );
}
