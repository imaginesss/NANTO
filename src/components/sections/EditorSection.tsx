      {/* ESCRIBIR (EDITOR POR BLOQUES + POST-ITS) */}
      {tab === 'Escribir' &&
        (chapter.mode ||
          project.mode ||
          (project.k === 'Manga / Cómic' ? 'manhwa_imagen' : 'texto')) ===
          'texto' && (
          <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full pb-64 sm:pb-56">
            <div className="text-center rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/75 dark:bg-dark-surface-container-low/75 px-5 py-4 shadow-xs">
              <h2 className="font-headline text-3xl sm:text-4xl font-medium">
                {chapter.t || 'Sin título'}
              </h2>
              <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                Capítulo {data.ch + 1} · {chapter.s || 'Borrador'}
              </p>
            </div>

            <div
              className="relative min-h-[44vh] rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/65 dark:bg-dark-surface-container-low/65 p-5 sm:p-8 shadow-xs"
              ref={pinsContainerRef}
            >
              <div className="flex flex-col gap-4">
                {blocks.map((block, i) => {
                  if (block.img) {
                    return (
                      <div
                        key={i}
                        ref={(el) => {
                          blockWrapperRefs.current[i] = el;
                        }}
                        className="flex flex-col items-center gap-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface/70 dark:bg-dark-surface/70 p-3"
                      >
                        <img
                          src={block.img}
                          alt="Imagen del capítulo"
                          className="max-w-full rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = blocks.filter((_, idx) => idx !== i);
                            setBlocks(next.length ? next : [{ t: '' }]);
                          }}
                          className="px-3 py-1 rounded-full text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-light-on-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
                        >
                          Quitar imagen
                        </button>
                      </div>
                    );
                  }

                  const isEditingThis = draftIdx === i;
                  const displayValue = isEditingThis
                    ? draftText
                    : block.t || '';

                  return (
                    <div
                      key={i}
                      ref={(el) => {
                        blockWrapperRefs.current[i] = el;
                      }}
                      className={
                        block.w
                          ? 'pl-3.5 py-1.5 rounded-2xl bg-light-surface/70 dark:bg-dark-surface/70 border-l-2 border-accent-gold'
                          : ''
                      }
                    >
                      {(activeBlockIdx === i || Boolean(block.w)) && (
                        <div className="flex items-center justify-between gap-2 mb-1 text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {block.w && (
                              <span className="font-semibold text-light-on-surface dark:text-accent-gold truncate">
                                {block.w}
                              </span>
                            )}
                            {characterNames.length > 0 && (
                              <button
                                type="button"
                                onClick={() => cycleBlockSpeaker(i, block.w)}
                                className="px-2 py-0.5 rounded-full border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold transition-colors"
                              >
                                Cambiar voz
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={i === 0}
                              onClick={() => moveBlockAt(i, -1)}
                              aria-label="Subir bloque"
                              className="px-2 py-0.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low disabled:opacity-35 hover:border-accent-gold"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={i === blocks.length - 1}
                              onClick={() => moveBlockAt(i, 1)}
                              aria-label="Bajar bloque"
                              className="px-2 py-0.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low disabled:opacity-35 hover:border-accent-gold"
                            >
                              ↓
                            </button>
                          </div>
                        </div>
                      )}

                      <textarea
                        ref={(el) => {
                          textareaRefs.current[i] = el;
                        }}
                        rows={1}
                        value={displayValue}
                        placeholder={
                          block.w ? 'Escribe lo que dice…' : 'Escribe aquí…'
                        }
                        style={{
                          fontSize: `${fontSize}px`,
                          lineHeight: 1.65,
                          textAlign: block.al || 'left',
                          textIndent: block.ind ? '2em' : '0',
                        }}
                        onFocus={(e) => {
                          const el = e.currentTarget;
                          setActiveBlockIdx(i);
                          setDraftIdx(i);
                          setDraftText(block.t || '');
                          setIsTypingFocused(true);
                          onEditorFocusChange(true);

                          window.setTimeout(() => {
                            el.scrollIntoView({
                              block: 'nearest',
                              behavior: 'auto',
                            });
                          }, 120);
                        }}
                        onBlur={() => {
                          flushDraft(
                            i,
                            draftIdx === i ? draftText : block.t || ''
                          );
                          setIsTypingFocused(false);
                          onEditorFocusChange(false);
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          const el = e.currentTarget;
                          setDraftIdx(i);
                          setDraftText(val);

                          el.style.height = 'auto';
                          el.style.height = `${el.scrollHeight}px`;

                          el.scrollIntoView({
                            block: 'nearest',
                            behavior: 'auto',
                          });

                          if (flushTimerRef.current !== null) {
                            window.clearTimeout(flushTimerRef.current);
                          }
                          flushTimerRef.current = window.setTimeout(() => {
                            flushDraft(i, val);
                          }, 450);
                        }}
                        className="w-full bg-transparent border-0 p-0 resize-none overflow-hidden font-headline focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
              <div className="absolute inset-0 pointer-events-none">
                {pins.map((pin, idx) => {
                  const isFront = focusedPinIdx === idx;
                  const clampedX = Math.max(0, Math.min(pin.x ?? 10, 58));

                  return (
                    <div
                      key={idx}
                      onPointerDown={() => setFocusedPinIdx(idx)}
                      style={{
                        left: `${clampedX}%`,
                        top: `${Math.max(0, pin.y ?? 20)}px`,
                        backgroundColor: pin.c,
                        zIndex: isFront ? 20 : 10,
                      }}
                      className={`absolute pointer-events-auto rounded-2xl shadow-md text-[#1F1C14] border border-black/15 transition-shadow ${
                        pin.min ? 'w-11' : 'w-48 sm:w-52'
                      }`}
                    >
                      <div
                        style={{ touchAction: 'none' }}
                        onPointerDown={(e) => {
                          setFocusedPinIdx(idx);
                          startDragPin(
                            e,
                            idx,
                            e.currentTarget.parentElement as HTMLDivElement
                          );
                        }}
                        className="cursor-grab active:cursor-grabbing flex items-center justify-between px-2.5 py-1 text-xs select-none opacity-75 border-b border-black/10"
                        title="Arrastrar nota"
                      >
                        <span>⠿ Nota</span>
                        {pin.min && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updatePin(idx, { min: false });
                            }}
                            className="px-1 font-semibold"
                            title="Expandir"
                          >
                            ▢
                          </button>
                        )}
                      </div>

                      {!pin.min && (
                        <>
                          <textarea
                            rows={3}
                            value={pin.t}
                            placeholder="Anota una idea, escena o diálogo…"
                            onFocus={() => setFocusedPinIdx(idx)}
                            onChange={(e) =>
                              updatePin(idx, { t: e.target.value })
                            }
                            className="w-full bg-transparent border-0 px-2.5 py-1.5 text-xs leading-relaxed text-[#1F1C14] placeholder-black/45 resize-none focus:outline-none"
                          />

                          <div className="flex items-center gap-1.5 px-2.5 pb-2 justify-between">
                            {PIN_COLORS.map((color) => {
                              const selected = pin.c === color;
                              return (
                                <button
                                  key={color}
                                  type="button"
                                  aria-label="Cambiar color de nota"
                                  onClick={() => updatePin(idx, { c: color })}
                                  style={{ backgroundColor: color }}
                                  className={`w-4 h-4 rounded-full border transition-transform ${
                                    selected
                                      ? 'border-black scale-110 ring-1 ring-black/40'
                                      : 'border-black/25'
                                  }`}
                                />
                              );
                            })}
                          </div>
                        </>
                      )}

                      <div className="flex items-center justify-between gap-1 px-2 pb-1.5 pt-0.5 text-[11px]">
                        <div className="flex items-center gap-1">
                          {!pin.min && (
                            <button
                              type="button"
                              onClick={() => updatePin(idx, { min: true })}
                              className="px-1.5 py-0.5 rounded hover:bg-black/10"
                              title="Minimizar"
                            >
                              —
                            </button>
                          )}
                          {!pin.min && pin.t.trim().length > 0 && (
                            <button
                              type="button"
                              onClick={() => convertPinToBlock(pin.t)}
                              className="px-2 py-0.5 rounded-full bg-black/10 hover:bg-black/20 font-medium"
                              title="Insertar como bloque en el capítulo"
                            >
                              + Texto
                            </button>
                          )}
                        </div>

                        {!pin.min && (
                          <button
                            type="button"
                            onClick={() => {
                              if (pin.t && confirmPinDel !== idx) {
                                setConfirmPinDel(idx);
                                return;
                              }
                              setConfirmPinDel(null);
                              updateChapter({
                                pins: pins.filter((_, i) => i !== idx),
                              });
                            }}
                            onBlur={() => {
                              if (confirmPinDel === idx) setConfirmPinDel(null);
                            }}
                            className={`px-2 py-0.5 rounded-full font-medium ${
                              confirmPinDel === idx
                                ? 'bg-red-600 text-white'
                                : 'hover:bg-black/10'
                            }`}
                          >
                            {confirmPinDel === idx ? '¿Borrar?' : '✕'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <EditorToolbar
              anchorRef={editorAreaRef}
              activeBlock={
                getCurrentBlocksWithDraft()[
                  Math.min(
                    activeBlockIdx,
                    getCurrentBlocksWithDraft().length - 1
                  )
                ]
              }
              activeBlockIdx={Math.min(
                activeBlockIdx,
                getCurrentBlocksWithDraft().length - 1
              )}
              blockCount={getCurrentBlocksWithDraft().length}
              fontSize={fontSize}
              centerMode={Boolean(data.center)}
              canUndo={undoStack.length > 0}
              canRedo={redoStack.length > 0}
              extraPanel={extraPanel}
              wordCount={countWords(chapter.x)}
              charCount={chapter.x.length}
              saveStatus={saveStatus}
              characterNames={characterNames}
              newCharName={newCharName}
              findQuery={findQuery}
              replaceQuery={replaceQuery}
              findMessage={findMessage}
              onChangeExtraPanel={setExtraPanel}
              onChangeNewCharName={setNewCharName}
              onCreateAndUseChar={() => {
                const v = newCharName.trim();
                if (!v) return;
                onUpdateData((prev) => ({
                  ...prev,
                  x: {
                    ...prev.x,
                    personajes: [
                      ...prev.x.personajes,
                      { on: ['Nombre'], v: { Nombre: v } },
                    ],
                  },
                }));
                setNewCharName('');
                insertBlock({ w: v, t: '' });
              }}
              onInsertDialogue={(name) => insertBlock({ w: name, t: '' })}
              onInsertNarrator={() => insertBlock({ t: '—' })}
              onInsertParagraph={() => insertBlock({ t: '' })}
              onInsertSeparator={() => insertBlock({ t: '◇', al: 'center' })}
              onInsertImage={() =>
                pickAndResizeImage({ maxSize: 700, quality: 0.75 }, (src) =>
                  insertBlock({ img: src })
                )
              }
              onAddPin={addPin}
              onDuplicateBlock={handleDuplicateBlock}
              onMoveBlock={handleMoveBlock}
              onRemoveBlock={() => {
                const currentBlocks = getCurrentBlocksWithDraft();
                const safeIdx = Math.min(
                  activeBlockIdx,
                  currentBlocks.length - 1
                );
                const b = currentBlocks[safeIdx];
                if (!b) return;
                if (b.w) {
                  const next = [...currentBlocks];
                  const copy = { ...b };
                  delete copy.w;
                  next[safeIdx] = copy;
                  setBlocks(next, safeIdx);
                } else if (currentBlocks.length > 1) {
                  const next = currentBlocks.filter((_, i) => i !== safeIdx);
                  setBlocks(next, Math.max(0, safeIdx - 1));
                } else {
                  setBlocks([{ t: '' }], 0);
                }
              }}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onWrapSelection={wrapSelection}
              onToggleHeading={handleToggleHeading}
              onToggleBlockquote={handleToggleBlockquote}
              onSetAlign={(al: TextAlign) =>
                styleActiveBlock((b) => ({ ...b, al }))
              }
              onToggleIndent={() =>
                styleActiveBlock((b) => ({ ...b, ind: !b.ind }))
              }
              onChangeFontSize={(delta) =>
                onUpdateData((prev) => ({
                  ...prev,
                  size: Math.max(14, Math.min(32, (prev.size || 20) + delta)),
                }))
              }
              onToggleCenterMode={() =>
                onUpdateData((prev) => ({ ...prev, center: !prev.center }))
              }
              onChangeFindQuery={(v) => {
                setFindQuery(v);
                setFindCursor(0);
              }}
              onChangeReplaceQuery={setReplaceQuery}
              onFindNext={handleFindNext}
              onReplaceAll={handleReplaceAll}
              onCopyChapter={handleCopyChapter}
              onExportTxt={handleExportChapterTxt}
              onExportPng={handleExportPng}
              onOpenNotes={() => onChangeTab('Notas')}
              onOpenReview={() => onChangeTab('Revisar')}
              onOpenRead={() => onChangeTab('Leer')}
            />
          </div>
        )}
