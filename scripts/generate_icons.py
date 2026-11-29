#!/usr/bin/env python3
"""Gera ícones PNG (16x16, 48x48, 128x128) para a extensão Modo Caverna — Foco."""

from pathlib import Path
from PIL import Image, ImageDraw


def draw_icon(size: int) -> Image.Image:
    # Desenha em alta resolução (4x) e reduz com LANCZOS para antialiasing limpo
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Fundo obsidian arredondado com borda sutil
    pad = int(s * 0.05)
    radius = int(s * 0.24)
    draw.rounded_rectangle(
        [pad, pad, s - pad, s - pad],
        radius=radius,
        fill=(15, 19, 25, 255),
        outline=(245, 158, 11, 220),
        width=max(2, int(s * 0.045)),
    )

    # Arco de "caverna" / escudo minimalista em âmbar quente
    cx = s // 2
    arch_left = int(s * 0.22)
    arch_right = int(s * 0.78)
    arch_top = int(s * 0.20)
    arch_bottom = int(s * 0.82)
    stroke = max(4, int(s * 0.095))

    # Silhueta externa do arco
    draw.pieslice(
        [arch_left, arch_top, arch_right, arch_top + (arch_right - arch_left)],
        start=180,
        end=360,
        fill=(245, 158, 11, 255),
    )
    mid_y = arch_top + (arch_right - arch_left) // 2
    draw.rectangle(
        [arch_left, mid_y, arch_right, arch_bottom],
        fill=(245, 158, 11, 255),
    )

    # Interior escuro da caverna
    inner_left = arch_left + stroke
    inner_right = arch_right - stroke
    inner_top = arch_top + stroke
    draw.pieslice(
        [inner_left, inner_top, inner_right, inner_top + (inner_right - inner_left)],
        start=180,
        end=360,
        fill=(15, 19, 25, 255),
    )
    inner_mid_y = inner_top + (inner_right - inner_left) // 2
    draw.rectangle(
        [inner_left, inner_mid_y, inner_right, arch_bottom + 2],
        fill=(15, 19, 25, 255),
    )

    # Ponto/chama de foco central (esmeralda/âmbar brilhante)
    flame_r = max(3, int(s * 0.115))
    flame_cy = int(s * 0.62)
    draw.ellipse(
        [cx - flame_r, flame_cy - flame_r, cx + flame_r, flame_cy + flame_r],
        fill=(34, 197, 94, 255),
    )

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    out_dir = Path(__file__).resolve().parent.parent / "icons"
    out_dir.mkdir(parents=True, exist_ok=True)

    for size in (16, 48, 128):
        icon = draw_icon(size)
        target = out_dir / f"icon-{size}.png"
        icon.save(target, format="PNG")
        print(f"Gerado: {target} ({size}x{size})")


if __name__ == "__main__":
    main()
