from io import BytesIO
from textwrap import wrap

from PIL import Image, ImageDraw, ImageFont


def home_social_card(public):
    """The Celestial Blue introduction shown when someone shares the homepage."""
    width, height = 1200, 630
    base = Image.new('RGB', (width, height), '#0c1446')
    with Image.open(public / 'celestial-wave.webp') as source:
        from PIL import ImageOps
        wave = ImageOps.fit(source.convert('RGB'), base.size, centering=(.65, .44))
    fade = Image.new('L', (width, 1))
    fade.putdata([round(175 * (x / (width - 1)) ** 2.3) for x in range(width)])
    base.paste(wave, mask=fade.resize(base.size))

    draw = ImageDraw.Draw(base)
    def font(size, serif=False):
        return (ImageFont.truetype(public / 'fonts' / 'instrument-serif.ttf', size)
                if serif else ImageFont.load_default(size=size))

    for x in range(720, width, 48):
        draw.line((x, 0, x, height), fill='#223769')
    for y in range(48, height, 48):
        draw.line((720, y, width, y), fill='#223769')

    draw.text((84, 105), 'abanggfaisal.my.id', font=font(28), fill='#b4d9fc')
    draw.text((78, 174), 'Halo, saya Faisal.', font=font(108, serif=True), fill='#f7faff')
    draw.multiline_text((84, 325), 'Mahasiswa kedokteran yang tertarik pada anatomi,\npendidikan kedokteran, dan desain digital.',
                        font=font(31), fill='#d6e6f7', spacing=12)
    draw.line((84, 485, 386, 485), fill='#7faedc', width=2)
    draw.text((84, 518), 'Tulisan, bahan belajar, dan proyek.', font=font(25), fill='#b4d9fc')
    output = BytesIO()
    base.save(output, format='JPEG', quality=90, optimize=True)
    return output.getvalue()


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
