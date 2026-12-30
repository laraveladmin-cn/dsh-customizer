function alignUp(value, alignment) {
  return Math.ceil(value / alignment) * alignment
}

function writeDirectory(buffer, offset, entries) {
  buffer.writeUInt16LE(0, offset + 12)
  buffer.writeUInt16LE(entries.length, offset + 14)
  entries.forEach((entry, index) => {
    const at = offset + 16 + index * 8
    buffer.writeUInt32LE(entry.id, at)
    buffer.writeUInt32LE(entry.directory ? ((0x80000000 | entry.offset) >>> 0) : entry.offset, at + 4)
  })
}

/**
 * Build a minimal PE32+ image carrying RT_ICON and RT_GROUP_ICON resources and
 * an Authenticode-style trailing certificate table, for pure PE tests.
 */
export function buildPeFixture({ iconCount = 6, signed = true } = {}) {
  const fileAlignment = 0x200
  const sectionAlignment = 0x1000
  const headersSize = 0x400
  const resourceRva = 0x1000
  const rootSize = 32
  const iconTypeOffset = rootSize
  const iconTypeSize = 16 + iconCount * 8
  const iconLangBase = iconTypeOffset + iconTypeSize
  const groupTypeOffset = iconLangBase + iconCount * 24
  const groupTypeSize = 24
  const groupLangOffset = groupTypeOffset + groupTypeSize
  const dataEntryBase = groupLangOffset + 24
  const dataEntryCount = iconCount + 1
  let blobOffset = alignUp(dataEntryBase + dataEntryCount * 16, 4)
  const iconBlobs = []
  for (let index = 0; index < iconCount; index += 1) {
    const blob = Buffer.alloc(8192, index + 1)
    iconBlobs.push({ offset: blobOffset, bytes: blob })
    blobOffset += blob.length
  }
  const groupBlob = Buffer.alloc(1024, 7)
  const group = { offset: blobOffset, bytes: groupBlob }
  blobOffset += groupBlob.length
  const sectionSize = alignUp(blobOffset, fileAlignment)
  const resource = Buffer.alloc(sectionSize)
  writeDirectory(resource, 0, [
    { id: 3, offset: iconTypeOffset, directory: true },
    { id: 14, offset: groupTypeOffset, directory: true },
  ])
  writeDirectory(resource, iconTypeOffset, Array.from({ length: iconCount }, (_, index) => ({
    id: index + 1,
    offset: iconLangBase + index * 24,
    directory: true,
  })))
  for (let index = 0; index < iconCount; index += 1) {
    const langOffset = iconLangBase + index * 24
    const dataEntryOffset = dataEntryBase + index * 16
    writeDirectory(resource, langOffset, [{ id: 1033, offset: dataEntryOffset, directory: false }])
    resource.writeUInt32LE(resourceRva + iconBlobs[index].offset, dataEntryOffset)
    resource.writeUInt32LE(iconBlobs[index].bytes.length, dataEntryOffset + 4)
    iconBlobs[index].bytes.copy(resource, iconBlobs[index].offset)
  }
  writeDirectory(resource, groupTypeOffset, [{ id: 1, offset: groupLangOffset, directory: true }])
  writeDirectory(resource, groupLangOffset, [{ id: 1033, offset: dataEntryBase + iconCount * 16, directory: false }])
  const groupEntry = dataEntryBase + iconCount * 16
  resource.writeUInt32LE(resourceRva + group.offset, groupEntry)
  resource.writeUInt32LE(group.bytes.length, groupEntry + 4)
  group.bytes.copy(resource, group.offset)

  const peOffset = 0x80
  const buffer = Buffer.alloc(headersSize)
  buffer.write('MZ', 0, 'latin1')
  buffer.writeUInt32LE(peOffset, 0x3c)
  buffer.write('PE\0\0', peOffset, 'latin1')
  const coff = peOffset + 4
  buffer.writeUInt16LE(0x8664, coff)
  buffer.writeUInt16LE(1, coff + 2)
  buffer.writeUInt16LE(240, coff + 16)
  buffer.writeUInt16LE(0x22, coff + 18)
  const opt = coff + 20
  buffer.writeUInt16LE(0x20b, opt)
  buffer.writeUInt32LE(sectionAlignment, opt + 32)
  buffer.writeUInt32LE(fileAlignment, opt + 36)
  buffer.writeUInt32LE(0x2000, opt + 56)
  buffer.writeUInt32LE(headersSize, opt + 60)
  buffer.writeUInt32LE(16, opt + 108)
  buffer.writeUInt32LE(resourceRva, opt + 112 + 2 * 8)
  buffer.writeUInt32LE(blobOffset, opt + 112 + 2 * 8 + 4)
  const section = opt + 240
  buffer.write('.rsrc', section, 'latin1')
  buffer.writeUInt32LE(blobOffset, section + 8)
  buffer.writeUInt32LE(resourceRva, section + 12)
  buffer.writeUInt32LE(sectionSize, section + 16)
  buffer.writeUInt32LE(headersSize, section + 20)
  buffer.writeUInt32LE(0x40000040, section + 36)
  let certificate = Buffer.alloc(0)
  if (signed) {
    certificate = Buffer.alloc(64, 0xaa)
    const certificateOffset = headersSize + sectionSize
    buffer.writeUInt32LE(certificateOffset, opt + 112 + 4 * 8)
    buffer.writeUInt32LE(certificate.length, opt + 112 + 4 * 8 + 4)
  }
  return {
    buffer: Buffer.concat([buffer, resource, certificate]),
    resourceRva,
    oldIconIds: Array.from({ length: iconCount }, (_, index) => index + 1),
    oldGroupBytes: group.bytes,
  }
}
