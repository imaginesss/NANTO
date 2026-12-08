import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  DoorOpen,
  LogOut,
  Plus,
  Quote,
  RefreshCw,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Project } from '../../types/nanto';
import {
  AuthorIdentity,
  RoomDoc,
  RoomMember,
  RoomMessage,
  createRoom,
  deleteRoom,
  deleteRoomMessage,
  joinRoomWithCapacityCheck,
  leaveRoom,
  listRooms,
  saveRoomMessage,
  subscribeRoomMembers,
  subscribeRoomMessages,
  updateRoomReading,
} from '../../lib/communitySync';

interface OnlineUser {
  uid: string;
  name: string;
  handle?: string;
  avatar?: string;
}

interface CommunityRoomsViewProps {
  currentUser: AuthorIdentity;
  projects: Project[];
  onOpenAuthorProfile: (uid: string) => void;
}

export const CommunityRoomsView: React.FC<CommunityRoomsViewProps> = ({
  currentUser,
  projects,
  onOpenAuthorProfile,
}) => {
  const [rooms, setRooms] = useState<RoomDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Crear sala
  const [createOpen, setCreateOpen] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [roomTopic, setRoomTopic] = useState('');
  const [roomDesc, setRoomDesc] = useState('');
  const [roomMax, setRoomMax] = useState(100);
  const [creating, setCreating] = useState(false);

  // Sala activa
  const [activeRoom, setActiveRoom] = useState<RoomDoc | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [typingNames, setTypingNames] = useState<string[]>([]);

  // Chat input
  const [msgText, setMsgText] = useState('');
  const [msgKind, setMsgKind] = useState<'chat' | 'quote'>('chat');
  const [sending, setSending] = useState(false);

  // Lectura grupal sincronizada
  const [showReadingPane, setShowReadingPane] = useState(false);
  const [readingTitle, setReadingTitle] = useState('');
  const [readingChapter, setReadingChapter] = useState('');
  const [readingExcerpt, setReadingExcerpt] = useState('');
  const [pickReadingOpen, setPickReadingOpen] = useState(false);
  const [pickProjIdx, setPickProjIdx] = useState(0);
  const [pickChapIdx, setPickChapIdx] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const readingBoxRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? '' : p)), 2800);
  }, []);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await listRooms(40);
      setRooms(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar las salas.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  // Suscripciones Firestore + WebSocket en la sala activa
  useEffect(() => {
    if (!activeRoom) {
      setMembers([]);
      setOnlineUsers([]);
      setMessages([]);
      setTypingNames([]);
      setWsConnected(false);
      return;
    }

    setReadingTitle(activeRoom.readingTitle || '');
    setReadingChapter(activeRoom.readingChapter || '');
    setReadingExcerpt(activeRoom.readingExcerpt || '');
    if (activeRoom.readingExcerpt) setShowReadingPane(true);

    const unsubMembers = subscribeRoomMembers(activeRoom.id, setMembers);
    const unsubMessages = subscribeRoomMessages(activeRoom.id, (fsList) => {
      setMessages((prev) => {
        const byId = new Map<string, RoomMessage>();
        fsList.forEach((m) => byId.set(m.id, m));
        // Conservar mensajes recientes recibidos por WS que aún estén llegando a Firestore
        prev.forEach((m) => {
          if (!byId.has(m.id) && Date.now() - m.createdAtMs < 15000) {
            byId.set(m.id, m);
          }
        });
        return Array.from(byId.values()).sort(
          (a, b) => a.createdAtMs - b.createdAtMs
        );
      });
    });

    // WebSocket para presencia en vivo, chat instantáneo, typing y lectura sincronizada
    let closed = false;
    let reconnectTimer: number | null = null;

    const connectWs = () => {
      if (closed) return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const url = `${proto}//${window.location.host}/ws/rooms`;
        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomId: activeRoom.id,
              uid: currentUser.uid,
              name: currentUser.name,
              handle: currentUser.handle,
              avatar: currentUser.avatar || '',
              maxMembers: activeRoom.maxMembers,
            })
          );
        };

        ws.onmessage = (ev) => {
          try {
            const payload = JSON.parse(String(ev.data)) as Record<string, unknown>;
            if (payload.type === 'presence:sync' && Array.isArray(payload.online)) {
              setOnlineUsers(payload.online as OnlineUser[]);
            } else if (payload.type === 'room:full') {
              showToast(
                `La sala alcanzó el límite máximo de ${payload.maxMembers} personas.`
              );
            } else if (payload.type === 'chat:message' && payload.message) {
              const incoming = payload.message as RoomMessage;
              setMessages((prev) => {
                if (prev.some((m) => m.id === incoming.id)) return prev;
                return [...prev, incoming].sort(
                  (a, b) => a.createdAtMs - b.createdAtMs
                );
              });
            } else if (payload.type === 'reading:sync') {
              if (typeof payload.readingTitle === 'string') {
                setReadingTitle(payload.readingTitle);
              }
              if (typeof payload.readingChapter === 'string') {
                setReadingChapter(payload.readingChapter);
              }
              if (typeof payload.readingExcerpt === 'string') {
                setReadingExcerpt(payload.readingExcerpt);
                if (payload.readingExcerpt) setShowReadingPane(true);
              }
              if (
                typeof payload.scrollPct === 'number' &&
                readingBoxRef.current
              ) {
                const el = readingBoxRef.current;
                el.scrollTop =
                  ((el.scrollHeight - el.clientHeight) * payload.scrollPct) / 100;
              }
            } else if (payload.type === 'typing' && typeof payload.name === 'string') {
              const n = payload.name;
              setTypingNames((prev) =>
                payload.isTyping
                  ? prev.includes(n)
                    ? prev
                    : [...prev, n]
                  : prev.filter((x) => x !== n)
              );
            }
          } catch {
            // ignorar mensajes malformados
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          if (!closed) {
            reconnectTimer = window.setTimeout(connectWs, 3000);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setWsConnected(false);
      }
    };

    connectWs();

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      unsubMembers();
      unsubMessages();
      if (wsRef.current) {
        try {
          if (wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
          }
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [activeRoom, currentUser, showToast]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const created = await createRoom({
        host: currentUser,
        name: roomName,
        topic: roomTopic,
        description: roomDesc,
        maxMembers: Math.min(100, Math.max(2, roomMax)),
      });
      setRooms((prev) => [created, ...prev]);
      setCreateOpen(false);
      setRoomName('');
      setRoomTopic('');
      setRoomDesc('');
      setRoomMax(100);
      setActiveRoom(created);
      showToast('Sala creada.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo crear la sala.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (room: RoomDoc) => {
    setJoiningId(room.id);
    setError('');
    try {
      await joinRoomWithCapacityCheck(room, currentUser);
      setActiveRoom(room);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudiste unirte a la sala.'
      );
    } finally {
      setJoiningId(null);
    }
  };

  const handleLeaveRoom = async () => {
    if (!activeRoom) return;
    const id = activeRoom.id;
    setActiveRoom(null);
    try {
      await leaveRoom(id, currentUser.uid);
    } catch {
      // ignorar
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      await deleteRoom(roomId);
      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      if (activeRoom?.id === roomId) setActiveRoom(null);
      showToast('Sala eliminada.');
    } catch {
      showToast('No se pudo eliminar la sala.');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !msgText.trim()) return;
    const text = msgText.trim();
    const kind = msgKind;
    const msgId = `msg_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;

    setMsgText('');
    setMsgKind('chat');
    setSending(true);

    // Emitir por WebSocket para latencia instantánea
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'chat:send', id: msgId, text, kind })
      );
      wsRef.current.send(JSON.stringify({ type: 'typing', isTyping: false }));
    }

    try {
      await saveRoomMessage({
        roomId: activeRoom.id,
        msgId,
        sender: currentUser,
        text,
        kind,
      });
    } catch {
      showToast('No se pudo guardar el mensaje.');
    } finally {
      setSending(false);
    }
  };

  const handleTypingChange = (val: string) => {
    setMsgText(val);
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({ type: 'typing', isTyping: val.trim().length > 0 })
    );
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'typing', isTyping: false }));
      }
    }, 2200);
  };

  const handleShareChapterToRoom = async () => {
    if (!activeRoom) return;
    const proj = projects[pickProjIdx];
    const chap = proj?.c[pickChapIdx];
    if (!proj || !chap) return;
    const title = proj.t || 'Sin título';
    const chapter = chap.t || `Capítulo ${pickChapIdx + 1}`;
    const excerpt = (chap.x || '').slice(0, 24000);

    setReadingTitle(title);
    setReadingChapter(chapter);
    setReadingExcerpt(excerpt);
    setShowReadingPane(true);
    setPickReadingOpen(false);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'reading:sync',
          readingTitle: title,
          readingChapter: chapter,
          readingExcerpt: excerpt,
          scrollPct: 0,
        })
      );
    }

    if (activeRoom.hostId === currentUser.uid) {
      try {
        await updateRoomReading(activeRoom.id, { title, chapter, excerpt });
        showToast('Lectura grupal sincronizada con la sala.');
      } catch {
        showToast('Sincronizada en vivo (no se pudo guardar en sala).');
      }
    } else {
      showToast('Fragmento enviado en vivo a los presentes.');
    }
  };

  /* ==================== SALA ACTIVA ==================== */
  if (activeRoom) {
    const isHost = activeRoom.hostId === currentUser.uid;
    const onlineSet = new Set(onlineUsers.map((u) => u.uid));

    return (
      <div className="flex flex-col gap-3">
        {toast && (
          <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-light-on-surface dark:bg-dark-on-surface text-light-background dark:text-dark-background text-xs font-medium shadow-lg">
            {toast}
          </div>
        )}

        {/* Cabecera de sala */}
        <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveRoom(null)}
              className="p-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0"
              title="Volver al listado"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-headline text-xl font-semibold truncate">
                {activeRoom.name}
              </h2>
              <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {activeRoom.topic ? `${activeRoom.topic} · ` : ''}
                {members.length}/{activeRoom.maxMembers} miembros ·{' '}
                {onlineUsers.length} en línea
                {wsConnected ? ' · WebSocket activo' : ' · Sincronía Firestore'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowReadingPane((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                showReadingPane
                  ? 'border-accent-gold bg-accent-gold/15'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Lectura grupal
            </button>
            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPickProjIdx(0);
                  setPickChapIdx(0);
                  setPickReadingOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Proyectar capítulo
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleLeaveRoom()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs hover:text-red-500"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
            {isHost && (
              <button
                type="button"
                onClick={() => void handleDeleteRoom(activeRoom.id)}
                title="Cerrar y eliminar sala"
                className="p-2 rounded-lg text-red-500 hover:bg-red-500/15"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Cuerpo: lectura grupal opcional + chat + lista de miembros */}
        <div
          className={`grid grid-cols-1 gap-3 ${
            showReadingPane
              ? 'lg:grid-cols-[1fr_1fr_220px]'
              : 'lg:grid-cols-[1fr_230px]'
          }`}
        >
          {/* Panel de lectura grupal sincronizada */}
          {showReadingPane && (
            <section className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col h-[56vh] min-h-[360px]">
              <header className="px-4 py-2.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] text-light-primary dark:text-accent-gold font-medium block">
                    Lectura grupal sincronizada
                  </span>
                  <h3 className="text-sm font-semibold truncate">
                    {readingTitle || 'Sin texto proyectado'}
                    {readingChapter ? ` · ${readingChapter}` : ''}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReadingPane(false)}
                  className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </header>
              <div
                ref={readingBoxRef}
                onScroll={() => {
                  if (!isHost || !readingBoxRef.current) return;
                  const el = readingBoxRef.current;
                  const denom = el.scrollHeight - el.clientHeight;
                  if (denom <= 0) return;
                  if (wsRef.current?.readyState === WebSocket.OPEN) {
                    wsRef.current.send(
                      JSON.stringify({
                        type: 'reading:sync',
                        scrollPct: Math.round((el.scrollTop / denom) * 100),
                      })
                    );
                  }
                }}
                className="flex-1 overflow-y-auto p-5 font-headline text-base leading-relaxed whitespace-pre-wrap"
              >
                {readingExcerpt ||
                  'Usa «Proyectar capítulo» para leer una escena en conjunto con toda la sala. El desplazamiento del anfitrión se sincroniza automáticamente.'}
              </div>
            </section>
          )}

          {/* Chat en tiempo real */}
          <section className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col h-[56vh] min-h-[360px]">
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2.5">
              {messages.length === 0 ? (
                <p className="text-xs text-center text-light-on-surface-variant dark:text-dark-on-surface-variant my-auto">
                  Aún no hay mensajes en esta sala. ¡Saluda al grupo o comparte
                  una cita de tu obra!
                </p>
              ) : (
                messages.map((m) => {
                  const isMine = m.senderId === currentUser.uid;
                  const canDel = isMine || isHost;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl px-3.5 py-2.5 max-w-[88%] flex flex-col gap-1 ${
                        m.kind === 'quote'
                          ? 'self-center w-full max-w-full border-l-4 border-accent-gold bg-accent-gold/10 font-headline italic'
                          : isMine
                            ? 'self-end bg-accent-gold/20 border border-accent-gold/40'
                            : 'self-start bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[11px]">
                        <button
                          type="button"
                          onClick={() => onOpenAuthorProfile(m.senderId)}
                          className="font-semibold hover:underline"
                        >
                          {m.senderName}
                        </button>
                        <div className="flex items-center gap-1.5 opacity-60">
                          <span className="font-mono tabular-nums text-[10px]">
                            {new Date(m.createdAtMs).toLocaleTimeString('es', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {canDel && (
                            <button
                              type="button"
                              onClick={() =>
                                void deleteRoomMessage(activeRoom.id, m.id)
                              }
                              className="hover:text-red-500"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
                        {m.text}
                      </p>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            {typingNames.length > 0 && (
              <p className="px-4 py-1 text-[11px] italic text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {typingNames.slice(0, 3).join(', ')}{' '}
                {typingNames.length === 1 ? 'está escribiendo…' : 'están escribiendo…'}
              </p>
            )}

            <form
              onSubmit={(e) => void handleSendMessage(e)}
              className="p-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-1.5"
            >
              <button
                type="button"
                title="Alternar formato cita literaria"
                onClick={() =>
                  setMsgKind((k) => (k === 'quote' ? 'chat' : 'quote'))
                }
                className={`p-2 rounded-lg border shrink-0 ${
                  msgKind === 'quote'
                    ? 'border-accent-gold bg-accent-gold/20 text-light-primary dark:text-accent-gold'
                    : 'border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <Quote className="w-4 h-4" />
              </button>
              <input
                type="text"
                maxLength={1500}
                value={msgText}
                onChange={(e) => handleTypingChange(e.target.value)}
                placeholder={
                  msgKind === 'quote'
                    ? 'Comparte una cita o fragmento destacado…'
                    : 'Escribe un mensaje en la sala…'
                }
                className="flex-1 min-w-0 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-xs outline-none focus:border-accent-gold"
              />
              <button
                type="submit"
                disabled={sending || !msgText.trim()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-40 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </section>

          {/* Lista de miembros */}
          <aside className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 flex flex-col gap-2 max-h-[56vh] overflow-y-auto">
            <span className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-between">
              <span>Miembros</span>
              <span className="font-mono tabular-nums">
                {members.length}/{activeRoom.maxMembers}
              </span>
            </span>
            <div className="flex flex-col gap-1.5">
              {members.map((mem) => {
                const isOnline =
                  onlineSet.has(mem.uid) || mem.uid === currentUser.uid;
                return (
                  <button
                    key={mem.uid}
                    type="button"
                    onClick={() => onOpenAuthorProfile(mem.uid)}
                    className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-left"
                  >
                    <span className="relative shrink-0">
                      {mem.avatar ? (
                        <img
                          src={mem.avatar}
                          alt={mem.name}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover"
                        />
                      ) : (
                        <span className="w-7 h-7 rounded-full bg-accent-gold/80 text-light-on-primary-container text-[11px] font-semibold flex items-center justify-center">
                          {(mem.name || 'E')[0].toUpperCase()}
                        </span>
                      )}
                      <span
                        className={`w-2 h-2 rounded-full absolute bottom-0 right-0 ring-1 ring-white dark:ring-black ${
                          isOnline ? 'bg-emerald-500' : 'bg-zinc-400'
                        }`}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium truncate">
                        {mem.name}
                        {mem.uid === activeRoom.hostId ? ' ★' : ''}
                      </span>
                      {mem.handle && (
                        <span className="block text-[10px] opacity-60 truncate">
                          @{mem.handle}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {/* Modal proyectar capítulo */}
        {pickReadingOpen && (
          <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container p-5 flex flex-col gap-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-xl font-medium">
                  Proyectar capítulo en la sala
                </h3>
                <button
                  type="button"
                  onClick={() => setPickReadingOpen(false)}
                  className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <label className="flex flex-col gap-1 text-xs">
                <span>Obra</span>
                <select
                  value={Math.min(pickProjIdx, projects.length - 1)}
                  onChange={(e) => {
                    setPickProjIdx(Number(e.target.value));
                    setPickChapIdx(0);
                  }}
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                >
                  {projects.map((p, i) => (
                    <option key={i} value={i}>
                      {p.t || 'Sin título'}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span>Capítulo</span>
                <select
                  value={Math.min(
                    pickChapIdx,
                    (projects[pickProjIdx]?.c.length || 1) - 1
                  )}
                  onChange={(e) => setPickChapIdx(Number(e.target.value))}
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                >
                  {(projects[pickProjIdx]?.c || []).map((c, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {c.t || 'Sin título'}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPickReadingOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareChapterToRoom()}
                  className="px-4 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
                >
                  Proyectar ahora
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ==================== LISTADO DE SALAS ==================== */
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-2xl font-medium">
            Salas de escritura y lectura grupal
          </h2>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Chat en tiempo real por WebSocket + Firestore con control estricto
            de aforo (máx. 100 participantes por sala).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadRooms()}
            className="p-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva sala
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-10 text-center">
          Cargando salas disponibles…
        </p>
      ) : rooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-10 text-center flex flex-col items-center gap-3">
          <Users className="w-8 h-8 opacity-40" />
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Aún no hay salas creadas. Abre la primera sala para conversar o leer
            capítulos en grupo.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
          >
            Crear primera sala
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((room) => (
            <article
              key={room.id}
              className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] text-light-primary dark:text-accent-gold font-medium">
                    {room.topic || 'General'} · máx. {room.maxMembers}
                  </span>
                  <h3 className="font-headline text-xl font-semibold truncate">
                    {room.name}
                  </h3>
                </div>
                {room.hostId === currentUser.uid && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteRoom(room.id)}
                    className="p-1 text-red-500 hover:bg-red-500/15 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {room.description && (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 flex-1">
                  {room.description}
                </p>
              )}

              <div className="pt-2 mt-auto border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2 text-xs">
                <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  Anfitrión: {room.hostName}
                </span>
                <button
                  type="button"
                  disabled={joiningId === room.id}
                  onClick={() => void handleJoinRoom(room)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-50 shrink-0"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  {joiningId === room.id ? 'Entrando…' : 'Entrar'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal crear sala */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreateRoom(e)}
            className="w-full max-w-md rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container p-5 flex flex-col gap-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-2xl font-medium">
                Crear sala comunitaria
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span>Nombre de la sala</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Ej. Club de Fantasía Oscura"
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="flex flex-col gap-1">
                <span>Tema / género</span>
                <input
                  type="text"
                  maxLength={60}
                  value={roomTopic}
                  onChange={(e) => setRoomTopic(e.target.value)}
                  placeholder="Ej. Lectura, Manhwa…"
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span>Aforo máx. (2–100)</span>
                <input
                  type="number"
                  min={2}
                  max={100}
                  value={roomMax}
                  onChange={(e) =>
                    setRoomMax(
                      Math.min(100, Math.max(2, Number(e.target.value) || 100))
                    )
                  }
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs font-mono tabular-nums"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span>Descripción (opcional)</span>
              <textarea
                rows={3}
                maxLength={300}
                value={roomDesc}
                onChange={(e) => setRoomDesc(e.target.value)}
                placeholder="De qué trata la sala y reglas básicas…"
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
              />
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creating || roomName.trim().length < 2}
                className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-40"
              >
                {creating ? 'Creando…' : 'Abrir sala'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
