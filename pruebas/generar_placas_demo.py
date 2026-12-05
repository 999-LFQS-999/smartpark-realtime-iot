from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUTPUT_DIR = Path(__file__).resolve().parent / "imagenes_placas"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

PLACAS_DEMO = [
    ("4021-XRT", "BOLIVIA"),
    ("5892-KLP", "BOLIVIA"),
    ("1023-BCA", "BOLIVIA"),
    ("7714-SCZ", "BOLIVIA"),
    ("3350-LPZ", "BOLIVIA"),
]


def _cargar_fuente(size: int) -> ImageFont.ImageFont:
    """Carga una fuente TrueType legible para OCR con fallback seguro."""
    candidatos = [
        "arialbd.ttf",
        "DejaVuSans-Bold.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/calibrib.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for ruta in candidatos:
        try:
            return ImageFont.truetype(ruta, size)
        except Exception:
            continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def crear_placa(numero: str, pais: str):
    ancho, alto = 500, 250
    img = Image.new("RGB", (ancho, alto), color=(245, 247, 250))
    draw = ImageDraw.Draw(img)

    # Borde exterior grueso y marco azul interior
    draw.rectangle([(15, 15), (ancho - 15, alto - 15)], outline=(30, 41, 59), width=8)
    draw.rectangle([(25, 25), (ancho - 25, alto - 25)], outline=(37, 99, 235), width=3)

    # Tornillos en las 4 esquinas
    for (x, y) in [(40, 40), (ancho - 40, 40), (40, alto - 40), (ancho - 40, alto - 40)]:
        draw.ellipse([(x - 6, y - 6), (x + 6, y + 6)], fill=(148, 163, 184), outline=(71, 85, 105), width=2)

    font_pais = _cargar_fuente(26)
    font_num = _cargar_fuente(74)
    font_pie = _cargar_fuente(20)

    draw.text((ancho // 2, 52), pais, fill=(71, 85, 105), font=font_pais, anchor="mm")
    draw.text((ancho // 2, 132), numero, fill=(15, 23, 42), font=font_num, anchor="mm")
    draw.text((ancho // 2, alto - 44), "VEHICULO PARTICULAR", fill=(100, 116, 139), font=font_pie, anchor="mm")

    archivo_salida = OUTPUT_DIR / f"{numero}.jpg"
    img.save(archivo_salida, quality=95)
    print(f"[OK] Placa demo generada: {archivo_salida.name}")


if __name__ == "__main__":
    print("--- Generando imágenes de placas para banco de pruebas ---")
    for num, pais in PLACAS_DEMO:
        crear_placa(num, pais)
    print("Listo! Las imagenes se guardaron en 'pruebas/imagenes_placas/'.")
