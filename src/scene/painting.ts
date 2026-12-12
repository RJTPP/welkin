// Material regions are in the approved painting's native 1536 × 1024 space.
// Red = open sky. Green = water. Blue = lamp pool. Keep the source intact.
export function materialMap(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Cannot allocate the scene mask')
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = 'red'
  ctx.fill(new Path2D(
    'M24 16 H1512 V607 L1494 603 1474 607 1432 601 1408 597 1373 606 ' +
    '1354 606 1338 614 1318 614 1317 594 1315 593 1315 575 1312 594 1299 594 1299 611 ' +
    '1268 616 1250 610 1233 613 1209 606 1170 607 1157 601 1100 618 1064 621 ' +
    '1019 630 974 616 937 619 903 608 879 609 856 605 821 611 817 595 815 610 ' +
    '792 611 744 600 703 609 650 608 629 602 612 601 588 591 554 597 527 606 ' +
    '483 611 462 605 427 607 413 604 410 586 407 603 383 605 356 611 328 605 ' +
    '310 603 Q308 590 259 564 L240 530 221 524 Q192 500 183 546 L75 607 ' +
    '50 600 54 573 24 566 Z'
  ))
  ctx.fillStyle = 'lime'
  ctx.fill(new Path2D(
    'M1126 655 L1115 665 1078 682 1099 693 1211 710 1365 728 1322 773 ' +
    '1129 775 1057 767 1010 744 900 731 877 719 832 695 895 678 992 662 Z'
  ))
  ctx.globalCompositeOperation = 'lighter'
  const lamp = ctx.createRadialGradient(212, 805, 30, 212, 805, 456)
  lamp.addColorStop(0, '#0000ff')
  lamp.addColorStop(1, '#000000')
  ctx.fillStyle = lamp
  ctx.fillRect(0, 480, 680, 544)
  return canvas
}

export async function loadPaintings() {
  const load = async (path: string) => {
    const image = new Image()
    image.src = path
    await image.decode()
    return image
  }
  const [master, daylight] = await Promise.all([load('/master-02.png'), load('/daylight.png')])
  return { master, daylight }
}

export type Paintings = Awaited<ReturnType<typeof loadPaintings>>
