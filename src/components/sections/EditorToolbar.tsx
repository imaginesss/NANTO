  const containerPositionClass =
    effectiveDock === 'right'
      ? 'fixed right-2 sm:right-3 top-1/2 -translate-y-1/2 z-30 flex flex-col items-end gap-2 pointer-events-none'
      : effectiveDock === 'left'
        ? 'fixed left-2 sm:left-3 top-1/2 -translate-y-1/2 z-30 flex flex-col items-start gap-2 pointer-events-none'
        : isWriting
          ? 'fixed bottom-2.5 left-1/2 -translate-x-1/2 z-30 w-[min(95vw,28rem)] flex flex-col items-center pointer-events-none'
          : 'fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,25rem)] flex flex-col items-center pointer-events-none';

  const panelBtn =
    'px-3 py-1.5 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 hover:border-accent-gold transition-colors disabled:opacity-35';
  const panelBtnPrimary =
    'px-3 py-1.5 rounded-full text-xs font-medium bg-accent-gold text-light-on-primary-container hover:opacity-90 transition-opacity';

  return (
    <div key={isWriting ? 'bar-writing' : 'bar-idle'} className={containerPositionClass}>
      {extraPanel === 'archive' && (
        <div className="pointer-events-auto w-full max-w-sm flex flex-col gap-1.5 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-lg mb-2">
          <div className="flex items-center justify-between pb-2 mb-1 border-b border-light-outline-variant/45 dark:border-dark-outline-variant/45">
            <span className="text-xs font-semibold">Archivo</span>
            <button
              type="button"
              onClick={() => onChangeExtraPanel('none')}
              className="p-1.5 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface"
              aria-label="Cerrar Archivo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {onOpenVersionHistory && (
            <button
              type="button"
              onClick={() => {
                onChangeExtraPanel('none');
                onOpenVersionHistory();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
            >
              <span className="inline-flex items-center gap-2">
                <History className="w-4 h-4 text-amber-600 dark:text-accent-gold" />
                <span>Historial de versiones</span>
              </span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onCopyChapter();
              onChangeExtraPanel('none');
            }}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
          >
            <Copy className="w-4 h-4" />
            <span>Copiar al portapapeles</span>
          </button>

          {onCopyAo3Html && (
            <button
              type="button"
              onClick={() => {
                onCopyAo3Html();
                onChangeExtraPanel('none');
              }}
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
            >
              <FileCode2 className="w-4 h-4" />
              <span>Copiar para AO3 (HTML)</span>
            </button>
          )}

          {onInsertMarkdown && (
            <button
              type="button"
              onClick={() => {
                onInsertMarkdown();
                onChangeExtraPanel('none');
              }}
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
            >
              <FileText className="w-4 h-4" />
              <span>Insertar Markdown</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onExportTxt();
              onChangeExtraPanel('none');
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
          >
            <span className="inline-flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>Exportar capítulo (.TXT)</span>
            </span>
            <ChevronRight className="w-4 h-4 opacity-60" />
          </button>

          <div className="pt-2 mt-1 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-2 text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant flex justify-between">
            <span>
              {wordCount} pal. · {charCount} car.
            </span>
            <span>{saveStatus}</span>
          </div>
        </div>
      )}

      {manageOpen && (
        <div className="pointer-events-auto w-full max-w-xl max-h-[50vh] overflow-y-auto flex flex-col gap-2 p-3 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-md mb-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Barra {isWriting ? 'al escribir' : 'fuera del teclado'}
            </span>
            <button
              type="button"
              onClick={() => setManageOpen(false)}
              className={panelBtn}
            >
              Salir
            </button>
          </div>

          <ul className="flex flex-col gap-1">
            {activeTools.map((t, i) => (
              <li
                key={t.id}
                className="flex items-center gap-2 rounded-xl border border-light-outline-variant/55 dark:border-dark-outline-variant/55 bg-light-surface dark:bg-dark-surface px-2.5 py-1.5"
              >
                <span className="w-5 inline-flex items-center justify-center">
                  {t.icon}
                </span>
                <span className="flex-1 truncate text-xs">{t.label}</span>
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => moveTool(t.id, -1)}
                  className={`${panelBtn} !px-2`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={i === activeTools.length - 1}
                  onClick={() => moveTool(t.id, 1)}
                  className={`${panelBtn} !px-2`}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => saveAway(t.id)}
                  className={panelBtn}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {savedTools.map((t) => (
              <li
                key={t.id}
                className="flex items-center gap-2 rounded-xl border border-light-outline-variant/55 dark:border-dark-outline-variant/55 bg-light-surface dark:bg-dark-surface px-2.5 py-1.5"
              >
                <span className="w-5 inline-flex items-center justify-center">
                  {t.icon}
                </span>
                <span className="flex-1 truncate text-xs">{t.label}</span>
                <button
                  type="button"
                  onClick={() => useNow(t.id)}
                  className={panelBtnPrimary}
                >
                  Añadir
                </button>
              </li>
            ))}
          </ul>

          <div className="flex justify-end pt-1">
            <button type="button" onClick={resetTools} className={panelBtn}>
              Restablecer
            </button>
          </div>
        </div>
      )}
      {extraPanel === 'who' && (
        <div className="pointer-events-auto w-full max-w-xl max-h-[40vh] overflow-y-auto flex flex-col gap-2.5 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-md mb-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Personaje / Diálogo</span>
            <button
              type="button"
              onClick={() => onChangeExtraPanel('none')}
              className="p-1 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {characterNames.map((name) => (
              <button
                key={name}
                type="button"
                onPointerDown={keepFocus}
                onClick={() => onInsertDialogue(name)}
                className="px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                {name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCharName}
              onChange={(e) => onChangeNewCharName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onCreateAndUseChar();
                }
              }}
              placeholder="Nuevo personaje…"
              className="flex-1 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={onCreateAndUseChar}
              className={panelBtnPrimary}
            >
              Usar
            </button>
          </div>
        </div>
      )}

      {extraPanel === 'symbols' && (
        <div className="pointer-events-auto w-full max-w-xl flex flex-col gap-2.5 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-md mb-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Símbolos de escritura</span>
            <button
              type="button"
              onClick={() => onChangeExtraPanel('none')}
              className="p-1 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SYMBOL_ITEMS.map((sym) => (
              <button
                key={sym.label}
                type="button"
                title={sym.title}
                onPointerDown={keepFocus}
                onClick={() => onWrapSelection(sym.before, sym.after)}
                className="h-9 min-w-10 px-2.5 rounded-xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold"
              >
                {sym.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {extraPanel === 'find' && (
        <div className="pointer-events-auto w-full max-w-xl flex flex-col gap-2.5 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-md mb-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Buscar y reemplazar</span>
            <button
              type="button"
              onClick={() => onChangeExtraPanel('none')}
              className="p-1 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={findQuery}
              onChange={(e) => onChangeFindQuery(e.target.value)}
              placeholder="Buscar…"
              className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={replaceQuery}
              onChange={(e) => onChangeReplaceQuery(e.target.value)}
              placeholder="Reemplazar por…"
              className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={onFindNext}
                className={panelBtnPrimary}
              >
                Siguiente
              </button>
              <button
                type="button"
                onClick={onReplaceAll}
                className={panelBtn}
              >
                Todo
              </button>
            </div>
            {findMessage && (
              <span className="text-xs opacity-75">{findMessage}</span>
            )}
          </div>
        </div>
      )}

      <div
        className={`pointer-events-auto relative border backdrop-blur-md flex transition-colors ${
          isWriting
            ? 'px-2.5 py-2 gap-1.5 border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 shadow-md'
            : 'px-2.5 py-2 gap-2 border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 shadow-md'
        } ${
          isSideDock
            ? 'flex-col max-h-[75vh] w-12 rounded-3xl items-center'
            : 'items-center w-full max-w-full rounded-full'
        }`}
      >
        {!expanded && canScrollPrev && (
          <button
            type="button"
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(-180)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 hover:bg-light-surface dark:hover:bg-dark-surface"
          >
            {isSideDock ? (
              <ArrowUp className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={updateScrollArrows}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          onClickCapture={handleClickCapture}
          className={
            isSideDock
              ? 'flex-1 min-h-0 flex flex-col items-center gap-1.5 overflow-y-auto no-scrollbar py-1 cursor-grab active:cursor-grabbing'
              : expanded
                ? 'flex-1 flex flex-wrap items-center justify-center gap-1.5 py-0.5 px-1'
                : 'flex-1 min-w-0 flex items-center justify-evenly gap-1.5 overflow-x-auto no-scrollbar px-0.5'
          }
        >
          {activeTools.map((t) => {
            const active = isToolActive(t.id);
            const disabled = isToolDisabled(t.id);
            return (
              <button
                key={t.id}
                type="button"
                title={t.label}
                aria-label={t.label}
                aria-pressed={active}
                disabled={disabled}
                onPointerDown={keepFocus}
                onClick={() => runTool(t.id)}
                className={`w-11 h-10 inline-flex items-center justify-center rounded-2xl shrink-0 transition-colors ${
                  active
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface dark:hover:bg-dark-surface'
                } disabled:opacity-30 disabled:pointer-events-none`}
              >
                {t.icon}
              </button>
            );
          })}
        </div>

        {!expanded && canScrollNext && (
          <button
            type="button"
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(180)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 hover:bg-light-surface dark:hover:bg-dark-surface"
          >
            {isSideDock ? (
              <ArrowDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
        )}

        {!isWriting && (
          <>
            <span
              aria-hidden="true"
              className={
                isSideDock
                  ? 'w-5 h-px bg-light-outline-variant/50 dark:bg-dark-outline-variant/50 my-0.5 shrink-0'
                  : 'w-px h-5 bg-light-outline-variant/50 dark:bg-dark-outline-variant/50 mx-0.5 shrink-0'
              }
            />

            <button
              type="button"
              title="Cambiar posición de la barra"
              onPointerDown={keepFocus}
              onClick={cycleDockMode}
              className="w-9 h-9 inline-flex items-center justify-center rounded-full shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface"
            >
              <Columns2 className="w-4 h-4" />
            </button>

            {!isSideDock && (
              <button
                type="button"
                title={expanded ? 'Compactar' : 'Expandir'}
                onPointerDown={keepFocus}
                onClick={() => setExpanded((v) => !v)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface"
              >
                {expanded ? (
                  <Rows2 className="w-4 h-4" />
                ) : (
                  <LayoutGrid className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              title="Configurar herramientas de este estado"
              onPointerDown={keepFocus}
              onClick={() => setManageOpen((v) => !v)}
              className={`w-9 h-9 inline-flex items-center justify-center rounded-full shrink-0 transition-colors ${
                manageOpen
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
