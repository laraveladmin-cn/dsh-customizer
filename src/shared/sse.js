/** Incremental Server-Sent Events parser (pure text; no Node/DOM dependencies). */

/**
 * Create a streaming SSE parser. `push()` accepts arbitrarily split text
 * chunks; `end()` flushes a trailing unterminated line and pending event.
 * Only `data` and `event` fields are surfaced; comments/id/retry are ignored.
 */
export function createSseParser(onEvent) {
  let buffer = ''
  let dataLines = []
  let eventType = null

  function dispatch() {
    if (dataLines.length > 0) {
      const data = dataLines.join('\n')
      const event = eventType || 'message'
      dataLines = []
      eventType = null
      onEvent({ event, data })
    } else {
      eventType = null
    }
  }

  function processLine(line) {
    if (line === '') {
      dispatch()
      return
    }
    if (line.startsWith(':')) return
    const colon = line.indexOf(':')
    const field = colon < 0 ? line : line.slice(0, colon)
    let value = colon < 0 ? '' : line.slice(colon + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'data') dataLines.push(value)
    else if (field === 'event') eventType = value
  }

  return {
    push(text) {
      buffer += String(text ?? '')
      let newline
      while ((newline = buffer.indexOf('\n')) >= 0) {
        let line = buffer.slice(0, newline)
        buffer = buffer.slice(newline + 1)
        if (line.endsWith('\r')) line = line.slice(0, -1)
        processLine(line)
      }
    },
    end() {
      if (buffer.length > 0) {
        let line = buffer
        buffer = ''
        if (line.endsWith('\r')) line = line.slice(0, -1)
        processLine(line)
      }
      dispatch()
    },
  }
}
