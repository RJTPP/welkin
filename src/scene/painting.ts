// All silhouettes use Master 02's 1536 × 1024 coordinates. Painting from the
// horizon toward the viewer keeps the occluding silhouettes registered.
// The diagnostic palette distinguishes sky from water. The GPU can
// share red between the two because their vertical ranges never meet.
// Green stores room coverage independently, including antialiased edges.
const compact = { red: 'red', lime: 'red', black: 'black', blue: 'lime', cyan: 'yellow' }
export function materialMap(format: 'diagnostic' | 'rg' = 'diagnostic'): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 1024
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Cannot allocate the scene mask')
  const fill = (color: keyof typeof compact, path: string) => {
    ctx.fillStyle = format === 'rg' ? compact[color] : color
    ctx.fill(new Path2D(path), 'evenodd')
  }

  // Red is open sky above the mountain ridge. Black is the city, including
  // its silhouettes against the sky and across the reflection.
  fill('red',
    'M24 16 H1512 V596 L1490 599 1474 604 1440 598 1413 596 1373 606 ' +
    '1354 606 1338 614 1318 614 1317 594 1315 593 1314 578 1312 593 1299 594 1299 611 ' +
    '1268 616 1250 610 1233 613 1209 607 1170 613 1157 614 1110 625 1075 620 1064 625 ' +
    '1019 630 974 616 937 619 903 608 879 609 856 605 821 611 817 595 815 610 ' +
    '792 611 744 600 703 609 650 608 629 602 612 601 588 591 554 597 527 606 ' +
    '483 611 462 605 427 607 413 604 410 586 407 603 383 605 356 611 328 605 ' +
    '285 604 246 609 185 604 150 609 120 601 74 598 46 601 24 594 Z')

  // Green is the water between the banks. Cut the bridge deck and piers
  // out of the channel so even a low sun cannot shine through them.
  fill('lime',
    'M1127 658 L1115 665 1090 673 1080 684 1098 691 1148 699 1211 706 ' +
    '1294 717 1365 725 1322 773 1310 777 1295 779 1283 765 1268 773 ' +
    '1253 760 1236 755 1226 750 1209 750 1192 761 1171 749 1161 771 ' +
    '1152 772 1135 779 1118 776 1099 765 1080 765 1057 770 1034 768 ' +
    '1021 752 1007 756 998 765 976 756 965 747 951 744 939 737 922 734 ' +
    '910 726 899 722 892 713 876 717 865 708 851 705 840 703 821 701 ' +
    '851 694 888 688 935 677 979 666 1009 663 Z')
  fill('black',
    'M840 686 Q975 676 1104 682 V686 Q975 682 840 690 Z ' +
    'M887 689 h3 v8 h-3 Z M943 685 h4 v14 h-4 Z M1001 685 h4 v19 h-4 Z M1059 685 h3 v15 h-3 Z')

  // Blue is the room. Fine foliage is resolved against the ink in the shader.
  fill('blue', 'M0 0 H1536 V1024 H0 Z M24 16 H1512 V815 H20 Z')
  fill('blue',
    'M0 774 Q60 765 113 767 L100 864 H0 Z M108 845 L232 843 242 873 109 874 Z ' +
    'M78 605 Q84 593 100 602 L158 791 141 802 83 626 Z M94 600 L187 545 202 548 184 568 108 619 Z')
  fill('blue',
    'M187 649 Q185 606 207 579 L201 553 Q194 530 211 523 Q228 516 236 527 ' +
    'L251 561 Q291 563 320 601 C341 621 191 666 187 649 Z ' +
    'M185 545 C181 510 200 514 216 517 L214 521 C191 516 185 519 189 545 Z')
  fill('blue',
    'M1355 765 L1361 727 1505 721 1536 735 V915 L1302 872 1308 818 1322 809 1327 766 Z')

  // Below the sill green is free to mark bare wood. Props paint back over it.
  fill('cyan', 'M0 847 H1536 V1024 H0 Z')
  fill('blue',
    'M0 845 H234 L244 870 Q224 884 110 875 L94 880 H0 Z ' +
    'M1304 845 H1536 V929 L1448 934 Q1442 934 1437 928 L1306 858 Z ' +
    'M747 851 L758 843 Q850 841 922 830 Q991 824 1017 844 Q1045 818 1168 835 L1251 829 L1416 956 1436 978 Q1344 986 1120 991 L1100 994 ' +
    'Q1052 974 769 1002 L762 999 736 864 Z')
  fill('blue',
    'M420 812 C420 792 528 792 526 811 L515 904 Q488 928 429 910 L426 891 ' +
    'C370 883 383 810 422 828 Z M423 842 C396 824 388 879 426 878 Z')
  return canvas
}

export async function loadPainting(path: string) {
  const image = new Image()
  image.src = path
  await image.decode()
  if (image.naturalWidth !== 1536 || image.naturalHeight !== 1024) {
    throw new Error('Unexpected painting dimensions')
  }
  return image
}

export async function loadPaintings() {
  const [master, daylight] = await Promise.all([loadPainting('/master-02.png'), loadPainting('/daylight.png')])
  return { master, daylight }
}

export type Paintings = Awaited<ReturnType<typeof loadPaintings>>
