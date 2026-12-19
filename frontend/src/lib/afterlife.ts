// Draw in a 480 × 180 space. A stable seed keeps scenery fixed between frames.
export function paint(c: CanvasRenderingContext2D, garden: boolean, bonus: boolean, t: number) {
    let seed = 375;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const { sin, cos, PI } = Math;
    const gradient = (y: number, end: number, ...colors: string[]) => {
        const g = c.createLinearGradient(0, y, 0, end);
        colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
        return g;
    };
    const dot = (x: number, y: number, r: number, color: string | CanvasGradient) => {
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, r, 0, 2 * PI);
        c.fill();
    };
    const glow = (x: number, y: number, r: number, color: string) => {
        const light = c.createRadialGradient(x, y, 0, x, y, r);
        light.addColorStop(0, color);
        light.addColorStop(1, color.slice(0, 7) + '00');
        dot(x, y, r, light);
    };
    const shape = (d: string, color: string | CanvasGradient) => {
        c.fillStyle = color;
        c.fill(new Path2D(d));
    };
    c.save();
    c.scale(c.canvas.width / 480, c.canvas.height / 180);
    c.fillStyle = garden
        ? gradient(0, 122, '#132e48', '#498f92', '#fff0b1')
        : gradient(0, 120, '#180e20', '#85232d', '#ff7623');
    c.fillRect(0, 0, 480, 180);
    const light = garden ? '#ffda85' : '#ff4d12';
    glow(240, 99, 136, light + 'c0');

    if (garden) {
        // Light fans out behind the palace across the sky.
        c.save();
        c.translate(240, 111);
        c.rotate(t * .045);
        for (let i = 0; i < 36; i++) {
            c.rotate(PI / 18);
            shape('M0 0 L-6 -180 L9 -180Z', bonus ? '#ffe59932' : '#fff9cd15');
        }
        c.restore();
        dot(240, 76, 42, '#ffefbfa0');
        glow(240, 76, 68, '#fff9c7bd');
    }

    for (let layer = 0; layer < 3; layer++) {
        let ridge = 'M-1 180';
        for (let x = -1; x <= 501; x += garden ? 20 : 9) {
            const edge = Math.abs(x - 240) / 240;
            const y = 104 + 11 * layer - edge * (garden ? 28 : 58)
                - random() * (garden ? 9 : 38) + 7 * sin(x / 27 + layer);
            ridge += ' L' + x + ' ' + y;
        }
        shape(ridge + ' L501 180Z', (garden
            ? ['#589d93', '#287770', '#124a49']
            : ['#972b20', '#561724', '#250f1b'])[layer]);
    }

    if (garden) {
        // Domed pavilions and reflected light on the water.
        for (const x of [145, 180, 300, 335, 240]) {
            c.save();
            c.translate(x, 120);
            const scale = x === 240 ? 1 : .52;
            c.scale(scale, scale);
            c.fillStyle = '#ebce89';
            c.fillRect(-29, -47, 58, 47);
            shape('M-30 -47 Q-34 -63 0 -84 Q34 -63 30 -47Z', gradient(-84, -47, '#fff6ac', '#d79c36'));
            shape('M-27 -47 Q-23 -65 0 -84 Q-12 -66 -12 -47Z', '#fff8c177');
            c.fillStyle = '#ffedaa';
            c.fillRect(-1, -92, 2, 10);
            dot(0, -92, 2, '#fff4b4');
            for (const arch of [-20, 0, 20]) {
                c.save();
                c.translate(arch, 0);
                shape('M-7 0 V-29 Q-7 -36 0 -40 Q7 -36 7 -29 V0Z', arch ? '#377171' : '#fff8c5');
                c.restore();
            }
            c.restore();
        }
        for (const side of [-1, 1]) {
            for (let i = 0; i < 11; i++) {
                c.save();
                c.translate(240 + side * (75 + 17 * i), 124 + 13 * random());
                const size = .4 + random() * .6 + i * .04;
                c.scale(size, size);
                shape('M0 0 Q-23 -10 0 -82 Q23 -10 0 0Z', i % 2 ? '#103e39' : '#196052');
                shape('M0 -82 Q-14 -27 -6 -12 L0 -36Z', '#79b27065');
                c.restore();
            }
        }
    } else {
        // Obsidian spires frame a furnace and its iron portcullis.
        for (const side of [-1, 1]) {
            c.save();
            c.translate(240, 120);
            c.scale(side, 1);
            shape('M35 0 L40 -45 L46 -33 L66 -107 L72 -48 L86 -58 L92 -12 L125 -34 L160 10Z', '#260c18');
            shape('M39 0 L66 -107 L54 -29 L46 0Z', '#e64219');
            shape('M0 -78 Q28 -67 46 -29 L43 0 H32 V-23 Q23 -49 0 -62Z', '#30101b');
            c.restore();
        }
        glow(240, 98, 45, '#ffbd37');
        for (let i = -3; i <= 3; i++) {
            c.fillStyle = '#380f16';
            c.fillRect(238 + i * 9, 53 + Math.abs(i) * 7, 4, 68 - Math.abs(i) * 7);
        }
    }

    c.fillStyle = garden ? gradient(119, 180, '#84e0ca', '#12647a')
        : gradient(119, 180, '#ffdd42', '#ec3511', '#8f1310');
    c.fillRect(0, 119, 480, 61);
    for (let i = 0; i < 155; i++) {
        const y = 120 + random() * 60;
        const x = 240 + (random() - .5) * (y - 100) * 3.5;
        c.fillStyle = garden ? '#fffacb90' : '#ffdf4999';
        c.fillRect(x + 6 * sin(t * 3 + i), y, 3 + random() * 22, random() * 1.6);
    }
    for (const side of [-1, 1]) {
        c.save();
        c.translate(240, 0);
        c.scale(side, 1);
        shape('M245 100 L70 118 Q36 129 112 137 Q153 144 64 180 H245Z', garden ? '#104337' : '#210e19');
        for (let i = 0; i < 65; i++) {
            const x = 88 + random() * 155;
            const y = garden ? 124 + random() * 58 : 184 + random() * 12;
            if (garden) {
                dot(x, y, 4 + random() * 10, i % 2 ? '#176049' : '#207655');
                dot(x, y - 5, 1 + random() * 2, i % 3 ? '#f7b6a1' : '#ffe39c');
            } else {
                const h = (30 + random() * 69) * (.86 + .14 * sin(t * 8 + i));
                const sway = 7 * sin(i + t * 4);
                c.save();
                c.translate(x, y);
                shape(`M-13 0 C-23 ${-h * .55} ${sway + 9} ${-h * .5} ${sway} ${-h} C${sway + 24} ${-h * .52} -2 ${-h * .4} 15 0Z`,
                    gradient(-h, 0, '#ffcb4099', '#fa4511', '#751120'));
                c.restore();
            }
        }
        c.restore();
    }
    glow(240, 111, 34 + 7 * sin(t * 2), garden ? '#fffbb0dd' : '#ff8b17dd');
    for (let i = 0; i < (bonus ? 130 : 53); i++) {
        const x = random() * 480 + 5 * sin(i + t * 2);
        const y = 185 - (random() * 200 + t * (garden ? 12 : 39)) % 200;
        const r = .45 + random() * 1.25;
        c.globalAlpha = .6 + .4 * sin(t * 4 + i);
        dot(x, y, r, garden ? '#fff5ba' : '#ffb337');
        if (bonus && i % 3 === 0) {
            c.fillStyle = '#ffe898';
            c.fillRect(x - 4, y - .5, 8, 1);
            c.fillRect(x - .5, y - 5, 1, 10);
        }
    }
    c.restore();
}
