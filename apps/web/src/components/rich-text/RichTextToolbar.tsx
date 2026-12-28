'use client'

import { useState } from 'react'
import { unwrapLink, upsertLink } from '@platejs/link'
import { LinkPlugin } from '@platejs/link/react'
import {
  BoldIcon,
  CodeIcon,
  Heading2Icon,
  Heading3Icon,
  ItalicIcon,
  LinkIcon,
  PaletteIcon,
  PilcrowIcon,
  QuoteIcon,
  RedoIcon,
  StrikethroughIcon,
  UnderlineIcon,
  UndoIcon,
  UnlinkIcon,
} from 'lucide-react'
import { useEditorRef, useEditorSelector } from 'platejs/react'
import type { RichTextColor } from '@septima/shared'
import { RICH_TEXT_COLORS } from '@septima/shared'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Popover, PopoverPopup, PopoverTrigger } from '#/components/ui/popover.tsx'
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from '#/components/ui/toolbar.tsx'
import { Toggle } from '#/components/ui/toggle.tsx'
import { Tooltip, TooltipPopup, TooltipProvider, TooltipTrigger } from '#/components/ui/tooltip.tsx'
import { cn } from '#/lib/utils.ts'
import { ColorPlugin } from './plugins.ts'

const COLOR_LABELS: Record<RichTextColor, string> = {
  gold: 'Dorado',
  muted: 'Gris',
  destructive: 'Rojo',
}

const COLOR_DOTS: Record<RichTextColor, string> = {
  gold: 'bg-brand-gold',
  muted: 'bg-muted-foreground',
  destructive: 'bg-destructive',
}

/**
 * La barra del editor, armada como el particle `p-toolbar-1` de coss: un
 * `Toolbar` con grupos, separadores y botones con su tooltip. Cada botón que
 * alterna es un `Toggle` de coss, así se ve apretado cuando la marca está
 * activa.
 *
 * En un título solo quedan las marcas y el color: un nombre no lleva títulos,
 * citas ni enlaces.
 */
export default function RichTextToolbar({
  className,
  profile = 'body',
}: {
  className?: string
  profile?: 'body' | 'title'
}) {
  const editor = useEditorRef()
  const marks = useEditorSelector((current) => current.api.marks() ?? {}, [])
  const blockType = useEditorSelector((current) => current.api.block()?.[0]?.type ?? 'p', [])
  const [url, setUrl] = useState('')
  const [linkOpen, setLinkOpen] = useState(false)
  const [colorOpen, setColorOpen] = useState(false)
  const inLink = Boolean(marks[LinkPlugin.key])
  const color = typeof marks[ColorPlugin.key] === 'string' ? marks[ColorPlugin.key] : null

  function applyColor(next: RichTextColor | null) {
    if (next === null) {
      editor.tf.removeMarks(ColorPlugin.key)
    } else {
      editor.tf.addMarks({ [ColorPlugin.key]: next })
    }

    editor.tf.focus()
    setColorOpen(false)
  }

  function applyLink() {
    const value = url.trim()

    if (value !== '') {
      upsertLink(editor, { text: value, url: value })
    }

    editor.tf.focus()
    setUrl('')
    setLinkOpen(false)
  }

  return (
    <TooltipProvider>
      <Toolbar
        className={cn(
          'w-full flex-wrap gap-1 rounded-none border-0 border-border border-b bg-transparent p-1',
          className,
        )}
      >
        <ToolbarGroup>
          <ToolbarToggle
            active={Boolean(marks.bold)}
            label="Negrita"
            onPressedChange={() => editor.tf.toggleMark('bold')}
          >
            <BoldIcon />
          </ToolbarToggle>
          <ToolbarToggle
            active={Boolean(marks.italic)}
            label="Cursiva"
            onPressedChange={() => editor.tf.toggleMark('italic')}
          >
            <ItalicIcon />
          </ToolbarToggle>
          <ToolbarToggle
            active={Boolean(marks.underline)}
            label="Subrayado"
            onPressedChange={() => editor.tf.toggleMark('underline')}
          >
            <UnderlineIcon />
          </ToolbarToggle>
          <ToolbarToggle
            active={Boolean(marks.strikethrough)}
            label="Tachado"
            onPressedChange={() => editor.tf.toggleMark('strikethrough')}
          >
            <StrikethroughIcon />
          </ToolbarToggle>
          <ToolbarToggle
            active={Boolean(marks.code)}
            label="Código"
            onPressedChange={() => editor.tf.toggleMark('code')}
          >
            <CodeIcon />
          </ToolbarToggle>
        </ToolbarGroup>

        <ToolbarSeparator />

        <ToolbarGroup>
          <Popover onOpenChange={setColorOpen} open={colorOpen}>
            <Tooltip>
              <TooltipTrigger
                render={
                  <PopoverTrigger
                    onMouseDown={preventFocusSteal}
                    render={
                      <Toggle aria-label="Color del texto" pressed={color !== null} size="sm" />
                    }
                  >
                    <PaletteIcon />
                  </PopoverTrigger>
                }
              />
              <TooltipPopup sideOffset={8}>Color del texto</TooltipPopup>
            </Tooltip>
            <PopoverPopup
              align="start"
              className="w-44 p-1 [&_[data-slot=popover-viewport]]:p-0"
              side="bottom"
            >
              <div className="flex flex-col gap-0.5">
                {RICH_TEXT_COLORS.map((option) => (
                  <Button
                    className="h-8 justify-start px-2"
                    key={option}
                    onClick={() => applyColor(option)}
                    type="button"
                    variant="ghost"
                  >
                    <span className={cn('size-3 rounded-full', COLOR_DOTS[option])} />
                    {COLOR_LABELS[option]}
                  </Button>
                ))}
                <Button
                  className="h-8 justify-start px-2"
                  onClick={() => applyColor(null)}
                  type="button"
                  variant="ghost"
                >
                  Sin color
                </Button>
              </div>
            </PopoverPopup>
          </Popover>
        </ToolbarGroup>

        {profile === 'title' ? null : (
          <>
            <ToolbarSeparator />
            <ToolbarGroup>
              <ToolbarToggle
                active={blockType === 'p'}
                label="Párrafo"
                onPressedChange={() => editor.tf.setNodes({ type: 'p' })}
              >
                <PilcrowIcon />
              </ToolbarToggle>
              <ToolbarToggle
                active={blockType === 'h2'}
                label="Título"
                onPressedChange={() => editor.tf.setNodes({ type: 'h2' })}
              >
                <Heading2Icon />
              </ToolbarToggle>
              <ToolbarToggle
                active={blockType === 'h3'}
                label="Subtítulo"
                onPressedChange={() => editor.tf.setNodes({ type: 'h3' })}
              >
                <Heading3Icon />
              </ToolbarToggle>
              <ToolbarToggle
                active={blockType === 'blockquote'}
                label="Cita"
                onPressedChange={() => editor.tf.setNodes({ type: 'blockquote' })}
              >
                <QuoteIcon />
              </ToolbarToggle>
            </ToolbarGroup>

            <ToolbarSeparator />

            <ToolbarGroup>
              <Popover onOpenChange={setLinkOpen} open={linkOpen}>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <PopoverTrigger
                        onMouseDown={preventFocusSteal}
                        render={<Toggle aria-label="Enlace" pressed={inLink} size="sm" />}
                      >
                        <LinkIcon />
                      </PopoverTrigger>
                    }
                  />
                  <TooltipPopup sideOffset={8}>Enlace</TooltipPopup>
                </Tooltip>
                <PopoverPopup align="start" className="w-72 p-3" side="bottom">
                  <div className="flex flex-col gap-2">
                    <Input
                      aria-label="Dirección del enlace"
                      onChange={(event) => setUrl(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          applyLink()
                        }
                      }}
                      placeholder="https://…"
                      value={url}
                    />
                    <div className="flex items-center justify-end gap-2">
                      {inLink ? (
                        <Button
                          onClick={() => {
                            unwrapLink(editor)
                            editor.tf.focus()
                            setLinkOpen(false)
                          }}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          <UnlinkIcon />
                          Quitar
                        </Button>
                      ) : null}
                      <Button onClick={applyLink} size="sm" type="button">
                        Aplicar
                      </Button>
                    </div>
                  </div>
                </PopoverPopup>
              </Popover>
            </ToolbarGroup>
          </>
        )}

        <ToolbarSeparator />

        <ToolbarGroup>
          <ToolbarIconButton label="Deshacer" onClick={() => editor.tf.undo()}>
            <UndoIcon />
          </ToolbarIconButton>
          <ToolbarIconButton label="Rehacer" onClick={() => editor.tf.redo()}>
            <RedoIcon />
          </ToolbarIconButton>
        </ToolbarGroup>
      </Toolbar>
    </TooltipProvider>
  )
}

/**
 * Los botones de la barra no se llevan el foco al apretarlos: si lo hicieran, el
 * editor perdería la selección y la marca caería sobre un cursor que ya no
 * está. Es lo mismo que hacen los editores de escritorio.
 */
function preventFocusSteal(event: React.MouseEvent) {
  event.preventDefault()
}

function ToolbarIconButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ToolbarButton
            aria-label={label}
            onMouseDown={preventFocusSteal}
            render={<Button onClick={onClick} size="icon-sm" variant="ghost" />}
          >
            {children}
          </ToolbarButton>
        }
      />
      <TooltipPopup sideOffset={8}>{label}</TooltipPopup>
    </Tooltip>
  )
}

function ToolbarToggle({
  active,
  children,
  label,
  onPressedChange,
}: {
  active: boolean
  children: React.ReactNode
  label: string
  onPressedChange: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ToolbarButton
            aria-label={label}
            onMouseDown={preventFocusSteal}
            render={<Toggle onPressedChange={() => onPressedChange()} pressed={active} size="sm" />}
          >
            {children}
          </ToolbarButton>
        }
      />
      <TooltipPopup sideOffset={8}>{label}</TooltipPopup>
    </Tooltip>
  )
}
