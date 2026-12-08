from io import BytesIO
from textwrap import wrap

from PIL import Image, ImageDraw, ImageFont


def social_card(title, subtitle, background, accent):
    image = Image.new('RGB', (1200, 630), background)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((30, 30, 1170, 600), radius=34, outline=accent, width=2)
    draw.rounded_rectangle((147, 118, 215, 186), radius=18, fill=accent)
    draw.line(((165, 151), (178, 164), (198, 142)), fill=background, width=6, joint='curve')

    # Keep the title in the center-safe area of the preview.
    for size in range(88, 23, -4):
        font = ImageFont.load_default(size=size)
        lines = wrap(title, width=max(12, 1600 // size))
        if len(lines) <= 3 and size * len(lines) <= 228 and max(font.getlength(line) for line in lines) <= 900:
            break
    else:
        lines = lines[:3]
        lines[-1] = lines[-1].rstrip('.') + '…'

    draw.multiline_text((146, 217), '\n'.join(lines), fill='#fff9f0', font=font, spacing=9)
    draw.text((150, 500), subtitle, fill=accent, font=ImageFont.load_default(size=32))
    output = BytesIO()
    image.save(output, format='JPEG', quality=88, optimize=True)
    return output.getvalue()
