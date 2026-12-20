// Render the selected pose locally. A single JPEG is usable in chat apps and on phones.
export async function postcard(world, wish) {
  const photo = new Image()
  photo.src = './portrait.webp'
  await photo.decode()
  const page = document.createElement('canvas')
  const w = (page.width = 2160),
    h = (page.height = 3840)
  const c = page.getContext('2d')
  c.drawImage(photo, 0, 0, w, h)
  const shade = c.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, '#02112633')
  shade.addColorStop(0.68, '#05193300')
  shade.addColorStop(0.95, '#0807129c')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
  c.save()
  c.translate(w / 2, h * 0.743)
  c.scale(1, 0.126)
  const shadow = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.49)
  shadow.addColorStop(0, '#10040b')
  shadow.addColorStop(0.64, '#100409d9')
  shadow.addColorStop(1, '#10040900')
  c.fillStyle = shadow
  c.fillRect(-w, -w, w * 2, w * 2)
  c.restore()
  world.photograph(c, w, h)
  const gold = '#ffda91'
  c.strokeStyle = gold
  c.globalAlpha = 0.6
  c.lineWidth = 3
  c.strokeRect(52, 52, w - 104, h - 104)
  c.globalAlpha = 1
  c.textAlign = 'center'
  c.fillStyle = gold
  c.shadowColor = '#040814ac'
  c.shadowBlur = 22
  c.font = 'bold italic 201px Georgia,serif'
  c.fillText('Merry Christmas', w / 2, 470, w * 0.86)
  function ornament(y) {
    c.save()
    c.translate(w / 2, y)
    c.fillStyle = gold
    for (const s of [-1, 1]) {
      c.fillRect(s * 80, -2, s * 295, 4)
      c.beginPath()
      c.arc(s * 410, 0, 7, 0, Math.PI * 2)
      c.fill()
    }
    c.rotate(Math.PI / 4)
    c.fillRect(-26, -26, 52, 52)
    c.restore()
  }
  ornament(609)
  c.fillStyle = '#fff3d0'
  const text = wish.trim() || '愿你今冬有暖意，岁岁有欢喜'
  c.font = 'bold 105px "Songti SC", "Noto Serif CJK SC",serif'
  c.fillText(text, w / 2, 3365, w * 0.8)
  c.fillStyle = gold
  c.font = '600 53px Georgia,serif'
  c.letterSpacing = '14px'
  c.fillText('CHRISTMAS WISHES', w / 2, 3540, w * 0.68)
  return new Promise((resolve, reject) =>
    page.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('JPEG encode failed'))),
      'image/jpeg',
      0.965,
    ),
  )
}
