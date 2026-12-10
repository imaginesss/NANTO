<button
                    type="button"
                    aria-label={`Mover ${t.label} hacia arriba`}
                    title="Subir en la barra"
                    disabled={i === 0}
                    onClick={() => moveTool(t.id, -1)}
                    className={`${panelBtn} !px-2`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Mover ${t.label} hacia abajo`}
                    title="Bajar en la barra"
                    disabled={i === activeTools.length - 1}
                    onClick={() => moveTool(t.id, 1)}
                    className={`${panelBtn} !px-2`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Guardar ${t.label}`}
                    onClick={() => saveAway(t.id)}
                    className={panelBtn}
                  >
                    Guardar
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Guardadas */}
          <section className="flex flex-col gap-1.5">
            <h4 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              Guardadas / Más herramientas ({savedTools.length})
            </h4>
            {savedTools.length === 0 && (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Todas tus herramientas ya están en la barra.
              </p>
            )}
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {savedTools.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-2 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface px-2.5 py-1.5"
                >
                  <span className="w-6 inline-flex items-center justify-center shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {t.icon}
                  </span>
                  <span className="flex-1 min-w-0 truncate text-xs text-light-on-surface dark:text-dark-on-surface">
                    {t.label}
                  </span>
                  <button
                    type="button"
                    aria-label={`Usar ${t.label} ahora`}
                    onClick={() => useNow(t.id)}
                    className={panelBtnPrimary}
                  >
                    Usar ahora
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setManageOpen(false)}
              className={panelBtn}
            >
              Salir
            </button>
            <button type="button" onClick={resetTools} className={panelBtn}>
              Volver a lo básico
            </button>
          </div>
        </div>
      )}

      {/* Panel: Selector de personaje */}
      {extraPanel === 'who' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2.5 p-4 rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              Insertar diálogo de personaje
            </span>
            <button
              type="button"
              aria-label="Cerrar panel de personajes"
              onClick={() => onChangeExtraPanel('none')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 hover:border-accent-gold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {characterNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onInsertDialogue(name)}
                className="px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90"
              >
                {name}
              </button>
            ))}
            {characterNames.length === 0 && (
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Aún no tienes personajes creados. Crea uno rápido abajo:
              </span>
            )}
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
              placeholder="Nombre de personaje nuevo…"
              className="flex-1 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
            <button
              type="button"
              onClick={onCreateAndUseChar}
              className="px-3.5 py-1.5 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold"
            >
              Crear y usar
            </button>
          </div>
        </div>
      )}

      {/* Panel: Símbolos literarios en español */}
      {extraPanel === 'symbols' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2.5 p-4 rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Símbolos y puntuación literaria
            </span>
            <button
              type="button"
              aria-label="Cerrar símbolos"
              onClick={() => onChangeExtraPanel('none')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 hover:border-accent-gold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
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
                className="h-8 min-w-10 px-2.5 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-sm font-headline hover:border-accent-gold transition-colors"
              >
                {sym.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Panel: Buscar y reemplazar */}
      {extraPanel === 'find' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2.5 p-4 rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Buscar y reemplazar en el capítulo
            </span>
            <button
              type="button"
              aria-label="Cerrar búsqueda"
              onClick={() => onChangeExtraPanel('none')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 hover:border-accent-gold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={findQuery}
              onChange={(e) => onChangeFindQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onFindNext();
                }
              }}
              placeholder="Buscar texto…"
              className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
            <input
              type="text"
              value={replaceQuery}
              onChange={(e) => onChangeReplaceQuery(e.target.value)}
              placeholder="Reemplazar por…"
              className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onFindNext}
                className="px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Siguiente
              </button>
              <button
                type="button"
                onClick={onReplaceAll}
                className="px-3.5 py-1.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold"
              >
                Reemplazar todo
              </button>
            </div>
            {findMessage && (
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {findMessage}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Métricas discretas flotantes */}
      {!isSideDock && (
        <p className="pointer-events-auto text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant px-3.5 py-1 rounded-full bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 backdrop-blur-sm text-center shadow-xs">
          {wordCount.toLocaleString('es')} pal. · {charCount.toLocaleString('es')}{' '}
          car. · {wordCount > 0 ? `~${readingMinutes} min lectura · ` : ''}
          {saveStatus}
        </p>
      )}

      {/* Dock principal de herramientas */}
      <div
        className={`pointer-events-auto relative rounded-full border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md shadow-sm flex p-1 gap-0.5 ${
          isSideDock
            ? 'flex-col max-h-[76vh] w-10 rounded-3xl items-center'
            : 'items-center w-full max-w-full'
        }`}
      >
        {/* Botón flecha anterior (izquierda o arriba) */}
        {!expanded && canScrollPrev && (
          <button
            type="button"
            aria-label={isSideDock ? 'Desplazar barra hacia arriba' : 'Desplazar barra a la izquierda'}
            title={isSideDock ? 'Desplazar arriba' : 'Desplazar izquierda'}
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(-220)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors"
          >
            {isSideDock ? (
              <ArrowUp className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Contenedor desplazable (touch + wheel + drag-to-scroll) o expandido */}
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
              ? 'flex-1 min-h-0 flex flex-col items-center gap-0.5 overflow-y-auto no-scrollbar py-1 scroll-smooth cursor-grab active:cursor-grabbing'
              : expanded
                ? 'flex-1 flex flex-wrap items-center justify-center gap-1 py-0.5 px-1'
                : 'flex-1 min-w-0 flex items-center gap-0.5 overflow-x-auto no-scrollbar px-1 scroll-smooth cursor-grab active:cursor-grabbing'
          }
        >
          {activeTools.length === 0 && (
            <span className="px-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
              Toca el botón de ajustes para elegir tus herramientas
            </span>
          )}
          {barItems}
        </div>

        {/* Botón flecha siguiente (derecha o abajo) */}
        {!expanded && canScrollNext && (
          <button
            type="button"
            aria-label={isSideDock ? 'Desplazar barra hacia abajo' : 'Desplazar barra a la derecha'}
            title={isSideDock ? 'Desplazar abajo' : 'Desplazar derecha'}
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(220)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors"
          >
            {isSideDock ? (
              <ArrowDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Botón Posición de barra: automático / derecha / izquierda / abajo */}
        <button
          type="button"
          title={dockButtonTitle}
          aria-label="Cambiar posición de la barra"
          onPointerDown={keepFocus}
          onClick={cycleDockMode}
          className={`w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 transition-colors border ${
            isSideDock
              ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
              : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
        </button>

        {/* Botón Expandir / Compactar las herramientas activas */}
        {!isSideDock && (
          <button
            type="button"
            title={
              expanded
                ? 'Compactar en una sola fila desplazable'
                : 'Mostrar todas las herramientas de la barra en varias filas'
            }
            aria-label={expanded ? 'Compactar barra' : 'Expandir barra'}
            onPointerDown={keepFocus}
            onClick={() => setExpanded((v) => !v)}
            className={`w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 transition-colors border ${
              expanded
                ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {expanded ? (
              <Rows2 className="w-3.5 h-3.5" />
            ) : (
              <LayoutGrid className="w-3.5 h-3.5" />
            )}
          </button>
        )}

        {/* Botón Mis herramientas: elegir activas y guardadas (siempre visible) */}
        <button
          type="button"
          title="Elegir qué herramientas ver en la barra"
          aria-label="Mis herramientas"
          aria-expanded={manageOpen}
          onPointerDown={keepFocus}
          onClick={toggleManage}
          className={`w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 transition-colors border ${
            manageOpen
              ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
              : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
