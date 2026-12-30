import { parseIco } from './png-icon.js'

function fail() {
  throw Object.assign(new Error('unsupported PE layout'), { code: 'DESKTOP_ICON_BUILD_FAILED' })
}

function readDirectory(buf, directoryOffset) {
  const named = buf.readUInt16LE(directoryOffset + 12)
  const ids = buf.readUInt16LE(directoryOffset + 14)
  const entries = []
  for (let index = 0; index < named + ids; index += 1) {
    const entryOffset = directoryOffset + 16 + index * 8
    if (entryOffset + 8 > buf.length) fail()
    const name = buf.readUInt32LE(entryOffset)
    if (name & 0x80000000) continue
    const raw = buf.readUInt32LE(entryOffset + 4)
    entries.push({ id: name, isDirectory: Boolean(raw & 0x80000000), offset: raw & 0x7fffffff })
  }
  return entries
}

function collectLeaves(buf, rootOffset, typeId) {
  const typeEntry = readDirectory(buf, rootOffset).find((entry) => entry.id === typeId && entry.isDirectory)
  if (!typeEntry) return []
  const leaves = []
  for (const idEntry of readDirectory(buf, rootOffset + typeEntry.offset)) {
    if (!idEntry.isDirectory) continue
    for (const language of readDirectory(buf, rootOffset + idEntry.offset)) {
      if (language.isDirectory) continue
      const dataEntry = rootOffset + language.offset
      if (dataEntry + 16 > buf.length) fail()
      leaves.push({ id: idEntry.id, dataEntry })
    }
  }
  return leaves
}

function buildGroupData(frames, iconIds) {
  const data = Buffer.alloc(6 + frames.length * 14)
  data.writeUInt16LE(0, 0)
  data.writeUInt16LE(1, 2)
  data.writeUInt16LE(frames.length, 4)
  frames.forEach((frame, index) => {
    const offset = 6 + index * 14
    data[offset] = frame.width >= 256 ? 0 : frame.width
    data[offset + 1] = frame.height >= 256 ? 0 : frame.height
    data.writeUInt16LE(1, offset + 4)
    data.writeUInt16LE(32, offset + 6)
    data.writeUInt32LE(frame.bytes.length, offset + 8)
    data.writeUInt16LE(iconIds[index], offset + 12)
  })
  return data
}

function mergeIntervals(intervals) {
  const sorted = [...intervals].sort((a, b) => a.start - b.start)
  const merged = []
  for (const interval of sorted) {
    const last = merged[merged.length - 1]
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end)
    else merged.push({ ...interval })
  }
  return merged
}

function allocate(intervals, blobs) {
  const placements = []
  let intervalIndex = 0
  let cursor = intervals.length > 0 ? (intervals[0].start + 3) & ~3 : 0
  for (const blob of blobs) {
    let placed = false
    while (intervalIndex < intervals.length) {
      const interval = intervals[intervalIndex]
      if (cursor + blob.length <= interval.end) {
        placements.push({ fileOffset: cursor, length: blob.length })
        cursor += blob.length
        placed = true
        break
      }
      intervalIndex += 1
      if (intervalIndex < intervals.length) cursor = (intervals[intervalIndex].start + 3) & ~3
    }
    if (!placed) fail()
  }
  return placements
}

/**
 * Replace the icon resources of a Windows Electron executable in place.
 *
 * The new icon frames and RT_GROUP_ICON data are packed into the byte ranges
 * previously occupied by the old icon resources inside `.rsrc`, so file size,
 * section table and every section RVA stay unchanged. Unused old icon ids are
 * redirected to the first new frame. The Authenticode certificate directory is
 * cleared because modifying resources invalidates it; the backup restores the
 * original signed executable byte-for-byte. Keeping all resource data inside
 * `.rsrc` also keeps the PE readable by standard archive/PE inspection tools.
 */
export function patchPeIcon(exeBytes, icoBytes) {
  const buf = Buffer.isBuffer(exeBytes) ? exeBytes : Buffer.from(exeBytes)
  if (buf.length < 0x100 || buf.readUInt16LE(0) !== 0x5a4d) fail()
  const peOffset = buf.readUInt32LE(0x3c)
  if (peOffset + 24 > buf.length || buf.toString('latin1', peOffset, peOffset + 4) !== 'PE\0\0') fail()
  const coff = peOffset + 4
  const sectionCount = buf.readUInt16LE(coff + 2)
  const optionalSize = buf.readUInt16LE(coff + 16)
  const opt = coff + 20
  const magic = buf.readUInt16LE(opt)
  if (magic !== 0x10b && magic !== 0x20b) fail()
  const dataDirectories = opt + (magic === 0x20b ? 112 : 96)
  const directoryCount = buf.readUInt32LE(opt + (magic === 0x20b ? 108 : 92))
  if (directoryCount <= 4) fail()

  const sections = []
  for (let index = 0; index < sectionCount; index += 1) {
    const header = opt + optionalSize + index * 40
    if (header + 40 > buf.length) fail()
    sections.push({
      virtualSize: buf.readUInt32LE(header + 8),
      virtualAddress: buf.readUInt32LE(header + 12),
      rawSize: buf.readUInt32LE(header + 16),
      rawPointer: buf.readUInt32LE(header + 20),
    })
  }
  const endOfSections = Math.max(...sections.map((section) => section.rawPointer + section.rawSize))
  if (endOfSections > buf.length) fail()
  const certOffset = buf.readUInt32LE(dataDirectories + 4 * 8)
  const certSize = buf.readUInt32LE(dataDirectories + 4 * 8 + 4)
  if (certOffset && certSize) {
    if (certOffset < endOfSections || certOffset + certSize > buf.length) fail()
    for (let i = endOfSections; i < certOffset; i += 1) if (buf[i] !== 0) fail()
    for (let i = certOffset + certSize; i < buf.length; i += 1) if (buf[i] !== 0) fail()
  } else {
    for (let i = endOfSections; i < buf.length; i += 1) if (buf[i] !== 0) fail()
  }

  const resourceRva = buf.readUInt32LE(dataDirectories + 2 * 8)
  const resourceSection = sections.find((section) => (
    resourceRva >= section.virtualAddress
    && resourceRva < section.virtualAddress + Math.max(section.virtualSize, section.rawSize)
  ))
  if (!resourceSection) fail()
  const rootOffset = resourceSection.rawPointer + (resourceRva - resourceSection.virtualAddress)
  const sectionVa = resourceSection.virtualAddress
  const sectionRaw = resourceSection.rawPointer

  const iconLeaves = collectLeaves(buf, rootOffset, 3)
  const groupLeaves = collectLeaves(buf, rootOffset, 14)
  if (iconLeaves.length === 0 || groupLeaves.length === 0) fail()
  const iconById = new Map()
  for (const leaf of iconLeaves) {
    if (!iconById.has(leaf.id)) iconById.set(leaf.id, [])
    iconById.get(leaf.id).push(leaf.dataEntry)
  }
  const iconIds = [...iconById.keys()].sort((a, b) => a - b)
  const frames = parseIco(icoBytes)
  if (frames.length === 0) fail()
  const chosen = iconIds.length >= frames.length ? frames : frames.slice(frames.length - iconIds.length)
  const chosenIds = iconIds.slice(0, chosen.length)

  const intervals = []
  for (const leaf of [...iconLeaves, ...groupLeaves]) {
    const rva = buf.readUInt32LE(leaf.dataEntry)
    const size = buf.readUInt32LE(leaf.dataEntry + 4)
    if (size === 0 || rva < sectionVa) fail()
    const offset = sectionRaw + (rva - sectionVa)
    if (offset < sectionRaw || offset + size > sectionRaw + resourceSection.rawSize || offset + size > buf.length) fail()
    intervals.push({ start: offset, end: offset + size })
  }
  const free = mergeIntervals(intervals)
  const groupData = buildGroupData(chosen, chosenIds)
  const blobs = [...chosen.map((frame) => frame.bytes), groupData]
  const placements = allocate(free, blobs)
  const rvaOf = (placement) => sectionVa + (placement.fileOffset - sectionRaw)

  blobs.forEach((blob, index) => {
    const placement = placements[index]
    blob.copy(buf, placement.fileOffset, 0, blob.length)
  })
  for (let index = 0; index < chosen.length; index += 1) {
    const rva = rvaOf(placements[index])
    for (const dataEntry of iconById.get(chosenIds[index])) {
      buf.writeUInt32LE(rva, dataEntry)
      buf.writeUInt32LE(chosen[index].bytes.length, dataEntry + 4)
    }
  }
  const firstRva = rvaOf(placements[0])
  for (const id of iconIds) {
    if (chosenIds.includes(id)) continue
    for (const dataEntry of iconById.get(id)) {
      buf.writeUInt32LE(firstRva, dataEntry)
      buf.writeUInt32LE(chosen[0].bytes.length, dataEntry + 4)
    }
  }
  const groupRva = rvaOf(placements[placements.length - 1])
  for (const leaf of groupLeaves) {
    buf.writeUInt32LE(groupRva, leaf.dataEntry)
    buf.writeUInt32LE(groupData.length, leaf.dataEntry + 4)
  }
  // Modified resources invalidate Authenticode; clear the certificate table entry and PE checksum.
  buf.writeUInt32LE(0, dataDirectories + 4 * 8)
  buf.writeUInt32LE(0, dataDirectories + 4 * 8 + 4)
  buf.writeUInt32LE(0, opt + 64)
  // Drop the now-unreferenced Authenticode overlay; the file ends with its last section.
  return buf.subarray(0, endOfSections)
}
