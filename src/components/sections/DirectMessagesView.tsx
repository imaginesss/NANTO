import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  MessageCircle,
  Plus,
  Search,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import {
  AuthorIdentity,
  DirectChatDoc,
  DirectMessageDoc,
  PublicProfileDoc,
  deleteDirectMessage,
  getPublicProfile,
  listPublicProfiles,
  makeDirectChatId,
  sendDirectMessage,
  subscribeDirectMessages,
  subscribeMyDirectChats,
} from '../../lib/communitySync';
import { DecoratedAvatar } from './ProfileDecorations';

interface DirectMessagesViewProps {
  currentUser: AuthorIdentity & { avatarFrame?: string; accentColor?: string };
  initialTargetUid?: string | null;
  onClearInitialTarget?: () => void;
  onOpenProfile: (uid: string) => void;
}

interface ActivePeer {
  uid: string;
  name: string;
  handle?: string;
  avatar?: string;
  avatarFrame?: string;
  accentColor?: string;
}

function formatShortTime(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('es', { day: '2-digit', month: 'short' });
}

export const DirectMessagesView: React.FC<DirectMessagesViewProps> = ({
  currentUser,
  initialTargetUid,
  onClearInitialTarget,
  onOpenProfile,
}) => {
  const [chats, setChats] = useState<DirectChatDoc[]>([]);
  const [activePeer, setActivePeer] = useState<ActivePeer | null>(null);
  const [messages, setMessages] = useState<DirectMessageDoc[]>([]);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [allProfiles, setAllProfiles] = useState<PublicProfileDoc[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Suscripción en tiempo real a mis conversaciones
  useEffect(() => {
    const unsub = subscribeMyDirectChats(currentUser.uid, setChats);
    return () => unsub();
  }, [currentUser.uid]);

  // Si llegamos desde el botón «Mensaje» de otro perfil
  useEffect(() => {
    if (!initialTargetUid || initialTargetUid === currentUser.uid) return;
    let cancelled = false;
    void (async () => {
      const prof = await getPublicProfile(initialTargetUid);
      if (cancelled) return;
      setActivePeer({
        uid: initialTargetUid,
        name: prof?.name || 'Escritor en NANTO',
        handle: prof?.handle || undefined,
        avatar: prof?.avatar,
        avatarFrame: prof?.avatarFrame,
        accentColor: prof?.accentColor,
      });
      setPickerOpen(false);
      onClearInitialTarget?.();
    })();
    return () => {
      cancelled = true;
    };
  }, [initialTargetUid, currentUser.uid, onClearInitialTarget]);

  const activeChatId = activePeer
    ? makeDirectChatId(currentUser.uid, activePeer.uid)
    : null;

  const activeChatExists = useMemo(
    () => Boolean(activeChatId && chats.some((c) => c.id === activeChatId)),
    [activeChatId, chats]
  );

  // Suscripción en tiempo real a los mensajes del chat activo (solo si ya existe el documento)
  useEffect(() => {
    if (!activeChatId || !activeChatExists) {
      setMessages([]);
      return;
    }
    const unsub = subscribeDirectMessages(activeChatId, setMessages);
    return () => unsub();
  }, [activeChatId, activeChatExists]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  const openPicker = async () => {
    setPickerOpen((prev) => !prev);
    if (allProfiles.length === 0) {
      try {
        const list = await listPublicProfiles(60);
        setAllProfiles(list.filter((p) => p.uid !== currentUser.uid));
      } catch {
        // sin conexión
      }
    }
  };

  const filteredPicker = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return allProfiles;
    return allProfiles.filter((p) =>
      `${p.name} ${p.handle}`.toLowerCase().includes(q)
    );
  }, [allProfiles, pickerSearch]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer || sending) return;
    const text = draftText.trim();
    if (!text) return;
    setSending(true);
    setErrorMsg(null);
    setDraftText('');
    try {
      await sendDirectMessage(currentUser, activePeer, text);
    } catch {
      setDraftText(text);
      setErrorMsg(
        'No se pudo enviar el mensaje. Revisa tu conexión e inténtalo de nuevo.'
      );
    } finally {
      setSending(false);
    }
  };

  const getPeerFromChat = (chat: DirectChatDoc): ActivePeer => {
    const otherUid =
      chat.participants.find((id) => id !== currentUser.uid) || currentUser.uid;
    const meta = chat.participantMeta[otherUid];
    return {
      uid: otherUid,
      name: meta?.name || 'Escritor en NANTO',
      handle: meta?.handle,
      avatar: meta?.avatar,
      avatarFrame: meta?.avatarFrame,
      accentColor: meta?.accentColor,
    };
  };

  return (
    <div className="rounded-2xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low grid grid-cols-1 md:grid-cols-[290px_1fr] min-h-[520px] max-h-[72vh]">
      {/* Columna izquierda: bandeja de conversaciones */}
      <aside
        className={`border-b md:border-b-0 md:border-r border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-col min-h-0 ${
          activePeer ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-3.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-light-primary dark:text-dark-primary" />
            <h2 className="font-headline text-lg font-medium">Mensajes</h2>
          </div>
          <button
            type="button"
            onClick={() => void openPicker()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium hover:brightness-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo</span>
          </button>
        </div>

        {pickerOpen && (
          <div className="p-3 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-2">
            <label className="relative">
              <span className="sr-only">Buscar persona para chatear</span>
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-55" />
              <input
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Buscar escritor..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant text-xs focus:outline-none focus:border-accent-gold"
              />
            </label>
            <div className="max-h-44 overflow-y-auto flex flex-col gap-1">
              {filteredPicker.length === 0 ? (
                <p className="text-[11px] opacity-65 text-center py-2">
                  No hay otros escritores disponibles.
                </p>
              ) : (
                filteredPicker.slice(0, 20).map((prof) => (
                  <button
                    key={prof.uid}
                    type="button"
                    onClick={() => {
                      setActivePeer({
                        uid: prof.uid,
                        name: prof.name,
                        handle: prof.handle || undefined,
                        avatar: prof.avatar,
                        avatarFrame: prof.avatarFrame,
                        accentColor: prof.accentColor,
                      });
                      setPickerOpen(false);
                      setPickerSearch('');
                    }}
                    className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-left transition-colors"
                  >
                    <DecoratedAvatar
                      src={prof.avatar}
                      name={prof.name}
                      frame={prof.avatarFrame}
                      accent={prof.accentColor}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-medium truncate">
                        {prof.name}
                      </span>
                      <span className="block text-[10px] font-mono opacity-65 truncate">
                        {prof.handle ? `@${prof.handle}` : 'Escritor'}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
          {chats.length === 0 ? (
            <div className="p-6 text-center flex flex-col items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <p>Aún no tienes conversaciones directas.</p>
              <button
                type="button"
                onClick={() => void openPicker()}
                className="underline text-light-primary dark:text-dark-primary font-medium"
              >
                Iniciar un chat
              </button>
            </div>
          ) : (
            chats.map((chat) => {
              const peer = getPeerFromChat(chat);
              const selected = activePeer?.uid === peer.uid;
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => {
                    setActivePeer(peer);
                    setErrorMsg(null);
                  }}
                  className={`w-full p-3 flex items-center gap-3 text-left transition-colors ${
                    selected
                      ? 'bg-accent-gold/14'
                      : 'hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <DecoratedAvatar
                    src={peer.avatar}
                    name={peer.name}
                    frame={peer.avatarFrame}
                    accent={peer.accentColor}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold truncate">
                        {peer.name}
                      </span>
                      <span className="text-[10px] font-mono opacity-55 shrink-0">
                        {formatShortTime(chat.lastMessageAtMs)}
                      </span>
                    </div>
                    <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-0.5">
                      {chat.lastMessage
                        ? `${chat.lastSenderId === currentUser.uid ? 'Tú: ' : ''}${chat.lastMessage}`
                        : 'Sin mensajes todavía'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Columna derecha: hilo de conversación */}
      <div
        className={`flex flex-col min-h-0 ${
          activePeer ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activePeer ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <MessageCircle className="w-8 h-8 opacity-40" />
            <p className="font-headline text-xl text-light-on-surface dark:text-dark-on-surface">
              Chats privados entre escritores
            </p>
            <p className="text-xs max-w-xs leading-relaxed">
              Elige una conversación de la lista o pulsa <strong>Nuevo</strong>{' '}
              para intercambiar ideas, betas y comentarios en tiempo real.
            </p>
          </div>
        ) : (
          <>
            {/* Cabecera del chat */}
            <header className="px-4 py-3 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3 bg-light-surface-container/60 dark:bg-dark-surface-container/60">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActivePeer(null)}
                  className="md:hidden p-1.5 -ml-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                  aria-label="Volver a conversaciones"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <DecoratedAvatar
                  src={activePeer.avatar}
                  name={activePeer.name}
                  frame={activePeer.avatarFrame}
                  accent={activePeer.accentColor}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">
                    {activePeer.name}
                  </p>
                  <p className="text-[11px] font-mono opacity-65 truncate">
                    {activePeer.handle ? `@${activePeer.handle}` : 'Escritor'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenProfile(activePeer.uid)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ver perfil</span>
              </button>
            </header>

            {/* Mensajes */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2.5">
              {messages.length === 0 ? (
                <p className="text-xs text-center text-light-on-surface-variant dark:text-dark-on-surface-variant my-auto py-8">
                  Escribe el primer mensaje para saludar a{' '}
                  <strong>{activePeer.name}</strong>.
                </p>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderId === currentUser.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`group flex flex-col max-w-[80%] ${
                        mine ? 'self-end items-end' : 'self-start items-start'
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                          mine
                            ? 'bg-accent-gold text-light-on-primary-container rounded-br-sm'
                            : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 px-1">
                        <span className="text-[10px] font-mono opacity-55">
                          {formatShortTime(msg.createdAtMs)}
                        </span>
                        {mine && activeChatId && (
                          <button
                            type="button"
                            onClick={() =>
                              void deleteDirectMessage(activeChatId, msg.id)
                            }
                            title="Eliminar mensaje"
                            className="opacity-0 group-hover:opacity-70 hover:!opacity-100 text-[10px] transition-opacity"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {errorMsg && (
              <p className="px-4 py-1.5 text-xs text-red-500 bg-red-500/10">
                {errorMsg}
              </p>
            )}

            {/* Formulario de envío */}
            <form
              onSubmit={(e) => void handleSend(e)}
              className="p-3 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={2000}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={`Escribir a ${activePeer.name}...`}
                className="flex-1 rounded-xl bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2 text-sm focus:outline-none focus:border-accent-gold"
              />
              <button
                type="submit"
                disabled={sending || !draftText.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:brightness-95 disabled:opacity-45 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Enviar</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
