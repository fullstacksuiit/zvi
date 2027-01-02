#!/usr/bin/env python3
"""Writes the booking page, the route pages, the hire pages, the staff transport page and sitemap.xml. Run from the repo root: python3 _build/pages.py

The times and fares come from _build/timetable.json. The home page (index.html) is not written by this script.
"""
import json
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import quote, urlencode

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://zainventures.in"
# The booking page of Fleet Manager itself: the way out when ours cannot load.
FLEET_MANAGER = "https://fleetmanager.pythonanywhere.com"
BACKUP_BOOKING = f"{FLEET_MANAGER}/tickets/zain-ventures-india/"
PHONE, PHONE_TEXT = "+919337000323", "+91 93370 00323"
TICKET_WHATSAPP, HIRE_WHATSAPP = "16812393370", "919337000323"
# The ticket number is an automated booking assistant on a US number; saying so stops people taking it for a scam.
BOT_TEXT = "+1 681 239 3370"
EMAIL = "zainventures@outlook.com"
MAPS = "https://www.google.com/maps?cid=4369737631760114957"

TIMETABLE = json.loads((ROOT / "_build/timetable.json").read_text())
STOPS = TIMETABLE["stops"]
FARES = TIMETABLE["fares"]
# Only the full trip has sleeper fares so far. Shorter trips say "sleepers cost more" and point to the booking page.
SLEEPER_FARES = TIMETABLE.get("sleeper_fares", {})

BUS_KIND = "AC sleeper and seater bus"
LAYOUT = ("The lower deck has 24 seats and 5 single sleepers. "
          "The upper deck has 17 sleepers: 5 single and 12 double, which are two berths side by side.")
# Line icons on a 24 grid, drawn in the accent colour. Shared with the home page, which copies FACTS_HTML.
FACT_ICONS = {
    "ac": "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5",
    "bed": "M2 5v15M2 9h17a3 3 0 0 1 3 3v8M2 16h20M6 9v7",
    "seat": "M7 3h6a1 1 0 0 1 1 1l1 9H8L6 4a1 1 0 0 1 1-1ZM5 13h14a1 1 0 0 1 1 1v2H5ZM7 16l-1 5M18 16l1 5",
    "washroom": "M12 3v18M4.5 4.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M16.5 4.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M4 9h4v6H7v6H5v-6H4ZM16 9h4l1.5 7H20v5h-4v-5h-1.5Z",
    "plug": "M12 22v-5M9 8V2M15 8V2M18 8v4a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V8Z",
    "blanket": "M5 5h14a2 2 0 0 1 2 2v2H3V7a2 2 0 0 1 2-2ZM3 9h18v4H3ZM3 13h18v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM7 9v4M17 13v6",
    "cctv": "M3.5 7.5 16 4l2 6.5-12.5 3.5ZM18 7l3.5-1 .5 2.5-3.3 1M9 13l1 4H5M5 15v5",
    "suspension": "M12 2v3M12 19v3M4 5h16M4 19h16M6 5l12 2.8-12 2.8 12 2.8-12 2.8 12 2.8",
    "ticket": "M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2ZM13 5v2M13 11v2M13 17v2",
}
FACTS = [
    ("suspension", "Air suspension", "On both axles, so the ride stays smooth over bumps"),
    ("ac", "AC bus", "On every trip"), ("bed", "22 sleepers", "10 single, 12 double"), ("seat", "24 seats", "On the lower deck"),
    ("washroom", "Washroom", "Clean toilet"), ("plug", "Charging point", "And a reading light"), ("blanket", "Blanket", "And a water bottle"),
    ("cctv", "CCTV", "On board"), ("ticket", "E-ticket", "Pay by UPI or card"),
]
# The ride comfort fact spans the full row, above the others.
WIDE = ' class="wide"'
FACTS_HTML = "\n".join(
    f'        <div{WIDE if icon == "suspension" else ""}><svg class="fact-i" viewBox="0 0 24 24" aria-hidden="true"><path d="{FACT_ICONS[icon]}" /></svg><dt>{dt}</dt><dd>{dd}</dd></div>'
    for icon, dt, dd in FACTS)

# Booking-page key: (name, name in the stop table, state, name in Hindi)
TOWNS = {
    "ROURKELA": ("Rourkela", "Rourkela", "Odisha", "राउरकेला"),
    "BIRMITRAPUR": ("Birmitrapur", "Birmitrapur", "Odisha", "बीरमित्रपुर"),
    "SIMDEGA": ("Simdega", "Simdega", "Jharkhand", "सिमडेगा"),
    "GUMLA": ("Gumla", "Gumla", "Jharkhand", "गुमला"),
    "LOHARDEGA": ("Lohardaga", "Lohardaga", "Jharkhand", "लोहरदगा"),
    "CHATRA": ("Chatra", "Chatra", "Jharkhand", "चतरा"),
    "GAYA JI": ("Gaya", "Gaya (Gayaji)", "Bihar", "गया"),
    "JEHANABAD": ("Jehanabad", "Jehanabad", "Bihar", "जहानाबाद"),
    "PATNA": ("Patna", "Patna", "Bihar", "पटना"),
}

# Every stop to and from each end of the route, where the booking page sells that trip.
ROUTE_PAGES = [("ROURKELA", "PATNA"), ("PATNA", "ROURKELA")] + [
    pair for town in STOPS[1:-1]
    for pair in ((town, "PATNA"), ("PATNA", town), (town, "ROURKELA"), ("ROURKELA", town))
    if f"{pair[0]}>{pair[1]}" in FARES
]

HIRE_PAGES = [
    {
        "slug": "bus-hire-rourkela",
        "title": "Bus Hire in Rourkela: Reserve a Bus | Zain Bus",
        "description": "Hire a bus in Rourkela from Zain Ventures India. AC and non-AC, 20 to 50 seats, for weddings, tours and pilgrimages. Call or WhatsApp for a price.",
        "h1": "Bus hire in Rourkela",
        "lead": "Reserve a full bus for your group. Zain Ventures India has AC and non-AC buses with 20 to 50 seats.",
        "service": "Bus hire",
        "vehicles": [("AC buses", "20 to 50 seats"), ("Non-AC buses", "20 to 50 seats")],
        "faq": [
            ("How do I hire a bus in Rourkela?", "Call or WhatsApp {phone} with your date, route and group size. We reply with a price."),
            ("Which buses can I hire?", "AC and non-AC buses with 20 to 50 seats."),
            ("How much does it cost to reserve a bus?", "The price depends on the date, the route and the size of the bus. Send us these details and we reply with a price."),
            ("Can I hire a bus for a wedding?", "Yes. We hire out buses for weddings, tours, pilgrimages and corporate trips."),
        ],
        "hindi": "राउरकेला में बस बुकिंग: शादी, टूर, तीर्थ यात्रा और कॉर्पोरेट यात्रा के लिए 20 से 50 सीट की एसी और नॉन-एसी बस किराये पर लें। तारीख, रूट और यात्रियों की संख्या के साथ {phone} पर फ़ोन या व्हाट्सऐप करें।",
        "other": ("car-hire-rourkela", "Car hire in Rourkela"),
    },
    {
        "slug": "car-hire-rourkela",
        "title": "Car Hire in Rourkela: Sedans and SUVs | Zain Ventures",
        "description": "Hire a car in Rourkela from Zain Ventures India. Sedans and SUVs for weddings, tours, pilgrimages and corporate trips. Call or WhatsApp for a price.",
        "h1": "Car hire in Rourkela",
        "lead": "Hire a sedan or an SUV from Zain Ventures India for your trip.",
        "service": "Car hire",
        "vehicles": [("Sedans", "For small groups"), ("SUVs", "For families and longer trips")],
        "faq": [
            ("How do I hire a car in Rourkela?", "Call or WhatsApp {phone} with your date, route and group size. We reply with a price."),
            ("Which cars can I hire?", "Sedans and SUVs."),
            ("How much does it cost to hire a car?", "The price depends on the date, the route and the car. Send us these details and we reply with a price."),
            ("Do you also hire out buses?", "Yes. We have AC and non-AC buses with 20 to 50 seats."),
        ],
        "hindi": "राउरकेला में कार बुकिंग: शादी, टूर, तीर्थ यात्रा और कॉर्पोरेट यात्रा के लिए सेडान और एसयूवी किराये पर लें। तारीख, रूट और यात्रियों की संख्या के साथ {phone} पर फ़ोन या व्हाट्सऐप करें।",
        "other": ("bus-hire-rourkela", "Bus hire in Rourkela"),
    },
]

# Yearly staff transport for companies. Add a client here only after it agrees to appear on the site.
# (name, line below it, logo file in clients/ or a CLIENT_ICONS key)
# No Coca-Cola logo: the client is its bottler. No Odisha emblem: the Emblems and Names Act 1950 bars it in business without permission.
CLIENTS = [
    ("Rourkela Steel Plant", "Steel Authority of India (SAIL)", "sail.svg"),
    ("NIT Rourkela", "National Institute of Technology", "nit-rourkela.svg"),
    ("Hindustan Aqua", "Coca-Cola bottling plant, Rourkela", "bottle"),
    ("Sports & Youth Services Department", "Government of Odisha", "trophy"),
]
CLIENT_ICONS = {
    "bottle": "M10 2h4M10.5 2v4.5L8.6 9.3A4 4 0 0 0 8 11.400V20a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-8.600a4 4 0 0 0-.6-2.100L13.500 6.500V2M8 13h8M8 18h8",
    "trophy": "M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3.500v1.500A3.500 3.500 0 0 0 7 10M17 5h3.500v1.500A3.500 3.500 0 0 1 17 10M12 14v4M8 21h8M9.500 21a2.500 3 0 0 1 5 0",
}
CONTRACT_MESSAGE = """Hello Zain Ventures India, we want to discuss a yearly staff transport contract.

Company:
Number of staff:
Pickup area:
Work site:
Shift times:
Start date:"""
CONTRACT_PAGE = {
    "slug": "staff-transport-rourkela",
    "label": "Staff transport in Rourkela",
    "title": "Staff Transport in Rourkela: Yearly Bus Contracts | Zain",
    "description": "Staff transport in Rourkela on yearly contracts. Zain Ventures India carries company employees to and from work in AC and non-AC buses with 20 to 50 seats.",
    "h1": "Staff transport in Rourkela, on a yearly contract",
    "lead": "Zain Ventures India carries company staff to and from work. You get AC or non-AC buses with 20 to 50 seats, on a contract of at least one year.",
    "faq": [
        ("Who provides staff transport in Rourkela?", "Zain Ventures India provides staff transport for companies on yearly contracts. It is based in Rourkela, Odisha, and has AC and non-AC buses with 20 to 50 seats. Call or WhatsApp {phone}."),
        ("How long is a staff transport contract?", "At least one year. To hire a bus for one trip, reserve a bus instead."),
        ("How much does a staff bus contract cost?", "The price depends on the number of staff, the route, the shift times and the type of bus. Send us these details and we reply with a price."),
        ("Which buses can we have for our staff?", "AC and non-AC buses with 20 to 50 seats."),
        ("How do we ask for a contract?", "Call or WhatsApp {phone}. Tell us the number of staff, the pickup area, the work site, the shift times and the start date. A person answers."),
    ],
    "hindi": "राउरकेला में कंपनी के कर्मचारियों के लिए बस सेवा, कम से कम एक साल के कॉन्ट्रैक्ट पर। 20 से 50 सीट की एसी और नॉन-एसी बसें। कर्मचारियों की संख्या, पिकअप की जगह, काम की जगह और शिफ्ट के समय के साथ {phone} पर फ़ोन या व्हाट्सऐप करें।",
}

# The train most people try first on this route. Times are from public timetables (NTES, RailYatri, ixigo), checked in December 2026.
# Trains often run late and timetables change, so the pages say "about" and point to NTES.
TRAIN_PAGES = [
    {
        "slug": "rourkela-to-patna-train-or-bus", "a": "ROURKELA", "b": "PATNA",
        "train": "South Bihar Express (13287)", "leave": "3:20 PM", "arrive": "6:43 AM", "duration": "about 15h 20m",
    },
    {
        "slug": "patna-to-rourkela-train-or-bus", "a": "PATNA", "b": "ROURKELA",
        "train": "South Bihar Express (13288)", "leave": "8:10 PM", "arrive": "10:52 AM", "duration": "about 14h 40m",
    },
]
TRAIN_VIA = "Chakradharpur, Asansol and Jhajha"

ICONS = """<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="call" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></symbol><symbol id="wa" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></symbol></svg>"""
WA_ICON = '<svg class="wa-i" viewBox="0 0 24 24" aria-hidden="true"><use href="#wa" /></svg>'
CALL_ICON = '<svg class="call-i" viewBox="0 0 24 24" aria-hidden="true"><use href="#call" /></svg>'
HOME_ICON = ('<svg class="call-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
             '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></svg>')
MAIL_ICON = ('<svg class="call-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
             '<rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg>')



def name(key): return TOWNS[key][0]
def slug(a, b): return f"{name(a).lower()}-to-{name(b).lower()}-bus"
def whatsapp(number, text): return f"https://wa.me/{number}?text={quote(text)}"


def minutes(clock):
    time, half = clock.split()
    hour, minute = map(int, time.split(":"))
    return (hour % 12 + (12 if half == "PM" else 0)) * 60 + minute


def trip(a, b):
    """The stops from a to b, each with its clock time and its day (0 = the day the bus starts)."""
    forward = STOPS.index(a) < STOPS.index(b)
    order = STOPS if forward else STOPS[::-1]
    times = TIMETABLE["to_patna"] if forward else TIMETABLE["to_rourkela"][::-1]
    day, rows = 0, []
    for i, key in enumerate(order):
        if i and minutes(times[i]) < minutes(times[i - 1]):
            day += 1
        rows.append((key, times[i], day))
    rows = rows[order.index(a):order.index(b) + 1]
    first_day = rows[0][2]
    rows = [(key, clock, day - first_day) for key, clock, day in rows]
    total = minutes(rows[-1][1]) + rows[-1][2] * 1440 - minutes(rows[0][1])
    hours, mins = divmod(total, 60)
    return {
        "rows": rows, "leave": rows[0][1], "arrive": rows[-1][1], "next_day": rows[-1][2] > 0,
        "duration": f"{hours}h {mins}m" if mins else f"{hours}h", "fare": FARES.get(f"{a}>{b}"),
    }


def iso_time(clock):
    return f"{minutes(clock) // 60:02d}:{minutes(clock) % 60:02d}:00+05:30"


def hindi_time(clock):
    hour = minutes(clock) // 60
    part = "रात" if hour < 4 or hour >= 20 else "सुबह" if hour < 12 else "दोपहर" if hour < 16 else "शाम"
    return f"{part} {clock.split()[0]} बजे"


def booking_link(a, b):
    return "/book/?" + urlencode({"from": a, "to": b})


def fare_text(a, b):
    seat, sleeper = FARES[f"{a}>{b}"], SLEEPER_FARES.get(f"{a}>{b}")
    if sleeper:
        return (f"A seat costs ₹{seat}. A single sleeper costs ₹{sleeper['single']}. "
                f"A double sleeper costs ₹{sleeper['double']} for each berth.")
    return f"A seat costs ₹{seat}. Sleepers cost more. The booking page shows their fare."


def fare_html(a, b):
    seat, sleeper = FARES[f"{a}>{b}"], SLEEPER_FARES.get(f"{a}>{b}")
    if sleeper:
        return (f"<b>₹{seat}</b> a seat, <b>₹{sleeper['single']}</b> a single sleeper, "
                f"<b>₹{sleeper['double']}</b> a double sleeper berth. The booking page shows the days with a bus.")
    return f"<b>₹{seat}</b> a seat. Sleepers cost more. The booking page shows the days with a bus and the current fares."


def hindi_fare(a, b):
    seat, sleeper = FARES[f"{a}>{b}"], SLEEPER_FARES.get(f"{a}>{b}")
    if sleeper:
        return f"किराया: सीट ₹{seat}, सिंगल स्लीपर ₹{sleeper['single']}, डबल स्लीपर ₹{sleeper['double']} प्रति बर्थ।"
    return f"सीट का किराया ₹{seat} है। स्लीपर का किराया बुकिंग पेज पर देखें।"


def offers(a, b, url):
    seat, sleeper = FARES[f"{a}>{b}"], SLEEPER_FARES.get(f"{a}>{b}")
    items = [("Seat", seat)] + ([("Single sleeper", sleeper["single"]), ("Double sleeper, one berth", sleeper["double"])] if sleeper else [])
    return [{"@type": "Offer", "name": label, "price": str(price), "priceCurrency": "INR", "url": url} for label, price in items]


# The share preview: the night route map for trips, the fleet photo for hire. (file, width, height, alt text)
ROUTE_SHARE = ("og.jpg", 1200, 630, "The Zain bus driving the night route from Rourkela to Patna on a map")
HIRE_SHARE = ("bus.jpg", 1200, 848, "Four Zain buses parked side by side")


def page(path, title, description, json_ld, nav_book, body, bar, share=ROUTE_SHARE, head="", scripts=""):
    url = f"{SITE}/{path}/"
    graph = json.dumps({"@context": "https://schema.org", "@graph": json_ld}, ensure_ascii=False, indent=1)
    return f"""<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<title>{escape(title)}</title>
<meta name="description" content="{escape(description)}" />
<link rel="canonical" href="{url}" />
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
<meta name="theme-color" content="#ffffff" />
<link rel="icon" type="image/png" href="/logo-96.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<link rel="stylesheet" href="/pages.css" />{head}
<meta property="og:title" content="{escape(title)}" />
<meta property="og:description" content="{escape(description)}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="{url}" />
<meta property="og:image" content="{SITE}/{share[0]}" />
<meta property="og:image:width" content="{share[1]}" />
<meta property="og:image:height" content="{share[2]}" />
<meta property="og:image:alt" content="{share[3]}" />
<meta property="og:locale" content="en_IN" />
<meta property="og:site_name" content="Zain Ventures India" />
<meta name="twitter:card" content="summary_large_image" />
<script type="application/ld+json">
{graph}
</script>
</head>
<body>
{ICONS}
<header class="nav">
  <div class="wrap">
    <a class="brand" href="/"><img src="/logo.webp" alt="" width="28" height="28" />Zain Ventures India</a>
    <nav class="nav-links" aria-label="Primary"><a href="/rourkela-to-patna-bus/">Rourkela to Patna</a><a href="/patna-to-rourkela-bus/">Patna to Rourkela</a><a href="/bus-hire-rourkela/">Reserve a bus</a><a href="/staff-transport-rourkela/">Staff transport</a><a href="/car-hire-rourkela/">Car hire</a></nav>
    {nav_book}
  </div>
</header>

<main>
{body}
</main>

<footer class="foot">
  <div class="wrap">
    <div><strong>Zain Ventures India (Zain bus)</strong>Rourkela, Odisha 769001<br /><a class="map-link" href="{MAPS}" rel="noopener">Find us on Google Maps</a></div>
    <div><strong>Contact</strong><span class="reach"><a href="tel:{PHONE}">{PHONE_TEXT}</a><a class="ico" href="tel:{PHONE}" aria-label="Call {PHONE_TEXT}">{CALL_ICON}</a><a class="ico" href="https://wa.me/{HIRE_WHATSAPP}" aria-label="WhatsApp {PHONE_TEXT}">{WA_ICON}</a></span><a href="mailto:zainventures@outlook.com">zainventures@outlook.com</a></div>
    <div class="app-install" data-install hidden><strong>App</strong><button type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>Install the app</button></div>
    <div class="legal">© 2026 Zain Ventures India · Made by <a href="https://strix.co.in" rel="noopener">Strix</a></div>
  </div>
</footer>

<nav class="bar" aria-label="Quick actions">
  {bar}
</nav>{scripts}
<script src="/app.js" defer></script>
</body>
</html>
"""


def nav_contact(wa, call=True):
    """Call and WhatsApp in the top bar, which stays on screen. Phones hide them: the bottom bar has the same buttons."""
    phone = f'<a class="ico" href="tel:{PHONE}" aria-label="Call {PHONE_TEXT}" title="Call {PHONE_TEXT}">{CALL_ICON}</a>' if call else ""
    return f'<span class="quick">{phone}<a class="ico" href="{wa}" aria-label="WhatsApp" title="WhatsApp">{WA_ICON}</a></span>'


def breadcrumb(path, label):
    return {
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Zain Ventures India", "item": f"{SITE}/"},
            {"@type": "ListItem", "position": 2, "name": label, "item": f"{SITE}/{path}/"},
        ],
    }


def faq_parts(faq):
    """Returns the FAQ as HTML and as schema.org data. The phone numbers are links in the HTML only."""
    link = f'<a href="tel:{PHONE}">{PHONE_TEXT}</a>'
    bot = f'<a href="{escape(whatsapp(TICKET_WHATSAPP, "Hi, I want to book a ticket."))}">{BOT_TEXT}</a>'
    html = "\n".join(
        f"      <details><summary>{escape(q)}</summary><p>{escape(a).replace('{phone}', link).replace('{bot}', bot)}</p></details>" for q, a in faq)
    data = {
        "@type": "FAQPage",
        "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a.replace("{phone}", PHONE_TEXT).replace("{bot}", BOT_TEXT)}}
            for q, a in faq
        ],
    }
    return html, data


def more_links(skip):
    links = [(slug(a, b), f"{name(a)} to {name(b)} bus") for a, b in ROUTE_PAGES]
    links += [(t["slug"], f"{name(t['a'])} to {name(t['b'])}: train or bus") for t in TRAIN_PAGES]
    links += [(h["slug"], h["h1"]) for h in HIRE_PAGES] + [(CONTRACT_PAGE["slug"], CONTRACT_PAGE["label"])]
    return "\n".join(f'        <li><a href="/{path}/">{label}</a></li>' for path, label in links if path != skip)


def route_page(a, b):
    path, there, back = slug(a, b), trip(a, b), trip(b, a)
    A, B = name(a), name(b)
    label = f"{A} to {B} bus"
    arrive_day = ", next day" if there["next_day"] else ""
    arrive_text = f"{there['arrive']} the next day" if there["next_day"] else there["arrive"]
    seats = booking_link(a, b)
    wa = whatsapp(TICKET_WHATSAPP, f"Hi, I want to book a ticket from {A} to {B}.")

    rows = []
    for key, clock, day in there["rows"]:
        fare = FARES.get(f"{a}>{key}")
        cell = "Boarding" if key == a else f"₹{fare}" if fare else "Not sold online"
        when = clock + ("<small>Next day</small>" if day else "")
        rows.append(f"          <tr><td>{TOWNS[key][1]}<small>{TOWNS[key][2]}</small></td><td>{when}</td><td>{cell}</td></tr>")

    faq_html, faq_data = faq_parts([
        (f"What time does the bus leave {A} for {B}?",
         f"The Zain bus leaves {A} at {there['leave']} and reaches {B} at {arrive_text}. The trip takes {there['duration']}."),
        (f"How much is a bus ticket from {A} to {B}?",
         fare_text(a, b) + " The booking page shows the current fare for each date."),
        ("Which days does the bus run?",
         "The booking page shows the days with a bus. Choose your date there, or call {phone}."),
        (f"How do I book the {A} to {B} bus?",
         "Book online on the booking page, or on WhatsApp with our automated booking assistant at {bot}. It replies at any hour. "
         "To talk to a person, call or WhatsApp {phone}. Pay by UPI or card. The e-ticket is instant."),
        ("Which type of bus is it?", f"An {BUS_KIND}. {LAYOUT} It has air suspension on both axles, so the ride stays smooth over bumps."),
        ("Is there a washroom on the bus?", "Yes. The bus has a clean toilet."),
    ])
    # Rourkela to Birmitrapur and Rourkela to Simdega are not sold online, so their return trip has no fare and no booking link.
    sold_back = f"{b}>{a}" in FARES
    return_link = (f'<a class="more" href="/{slug(b, a)}/">{B} to {A} bus</a>' if (b, a) in ROUTE_PAGES
                   else f'<a class="more" href="{escape(booking_link(b, a))}">See seats</a>' if sold_back
                   else f'<a class="more" href="tel:{PHONE}">Call {PHONE_TEXT}</a>')
    back_fare = fare_text(b, a) if sold_back else "This trip is not sold online. Call us to ask about it."
    back_arrive = f"{back['arrive']} the next day" if back["next_day"] else back["arrive"]
    hindi_next = "अगले दिन " if there["next_day"] else ""

    body = f"""  <div class="wrap">
    <p class="crumbs"><a href="/">Home</a> › {label}</p>
    <div class="hero">
      <h1>{label}</h1>
      <p class="lead">The Zain {BUS_KIND} leaves {A} at {there['leave']} and reaches {B} at {arrive_text}. {fare_text(a, b)}</p>
      <div class="cta"><a class="pill" href="{escape(seats)}">See seats</a><a class="wa" href="{wa}">{WA_ICON}Book on WhatsApp</a><a class="wa wide-only" href="tel:{PHONE}">{CALL_ICON}{PHONE_TEXT}</a></div>
    </div>
    <article class="leg">
      <div class="clock">
        <div><b>{there['leave']}</b><span>{A}</span></div>
        <div class="dur"><i>{there['duration']}</i></div>
        <div class="end"><b>{there['arrive']}</b><span>{B}{arrive_day}</span></div>
      </div>
      <p class="fare">{fare_html(a, b)}</p>
    </article>
  </div>

  <section>
    <div class="wrap">
      <h2>Stops and times</h2>
      <table>
        <thead><tr><th>Stop</th><th>Time</th><th>Seat fare from {A}</th></tr></thead>
        <tbody>
{chr(10).join(rows)}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>On the bus</h2>
      <dl class="facts">
{FACTS_HTML}
      </dl>
      <p>{LAYOUT}</p>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>The return trip</h2>
      <p>The bus from {B} to {A} leaves at {back['leave']} and arrives at {back_arrive}. {back_fare}</p>
      {return_link}
    </div>
  </section>

  <section class="faq">
    <div class="wrap">
      <h2>Questions</h2>
{faq_html}
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2 lang="hi">{TOWNS[a][3]} से {TOWNS[b][3]} बस</h2>
      <p class="hindi" lang="hi">ज़ैन बस (Zain Ventures India) की एसी स्लीपर और सीटर बस {TOWNS[a][3]} से {hindi_time(there['leave'])} चलती है और {hindi_next}{hindi_time(there['arrive'])} {TOWNS[b][3]} पहुँचती है। बस में वॉशरूम है। {hindi_fare(a, b)} टिकट ऑनलाइन बुक करें, या <a href="tel:{PHONE}">{PHONE_TEXT}</a> पर फ़ोन या व्हाट्सऐप करें।</p>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>More routes</h2>
      <ul class="links">
{more_links(path)}
      </ul>
    </div>
  </section>"""

    def bus_stop(key):
        return {"@type": "BusStop", "name": name(key),
                "address": {"@type": "PostalAddress", "addressLocality": name(key), "addressRegion": TOWNS[key][2], "addressCountry": "IN"}}

    json_ld = [
        breadcrumb(path, label),
        {
            "@type": "BusTrip", "@id": f"{SITE}/{path}/#trip", "name": f"{A} to {B} AC sleeper bus",
            "provider": {"@id": f"{SITE}/#business"},
            "departureBusStop": bus_stop(a), "arrivalBusStop": bus_stop(b),
            "departureTime": iso_time(there["leave"]), "arrivalTime": iso_time(there["arrive"]),
            "description": f"{BUS_KIND.capitalize()} from {A} to {B}, with a washroom on board. The trip takes {there['duration']}.",
            "offers": offers(a, b, SITE + seats),
        },
        faq_data,
    ]
    title = f"{A} to {B} Sleeper Bus: Time & Fare | Zain Bus"
    description = (f"Zain AC sleeper bus from {A} to {B}: leaves {there['leave']}, arrives {arrive_text}. "
                   f"Washroom on board. Seats from ₹{there['fare']}. Book online or on WhatsApp.")
    nav_book = nav_contact(escape(wa)) + f'<a class="pill" href="{escape(seats)}">Book</a>'
    bar = (f'<a class="pill" href="{escape(seats)}">Book ticket</a>\n'
           f'  <a class="ghost" href="tel:{PHONE}" aria-label="Call">{CALL_ICON}<span>Call</span></a>\n'
           f'  <a class="ghost" href="{wa}" aria-label="Book on WhatsApp">{WA_ICON}<span>WhatsApp</span></a>')
    return path, page(path, title, description, json_ld, nav_book, body, bar)


def train_page(t):
    path, a, b = t["slug"], t["a"], t["b"]
    A, B = name(a), name(b)
    there = trip(a, b)
    label = f"{A} to {B}: train or bus"
    seats = booking_link(a, b)
    wa = whatsapp(TICKET_WHATSAPP, f"Hi, my train ticket is waitlisted. I want a bus seat from {A} to {B}.")
    stops = [TOWNS[key][0] for key, _, _ in there["rows"][1:-1]]
    stop_text = ", ".join(stops[:-1]) + " and " + stops[-1]
    stop_or = ", ".join(stops[:-1]) + " or " + stops[-1]
    gap = minutes(there["leave"]) - minutes(t["leave"])
    gap_text = f"about {round(abs(gap) / 60)} hours {'later' if gap > 0 else 'earlier'}"
    sleeper = SLEEPER_FARES.get(f"{a}>{b}")
    bus_fare_cell = (f"Seat ₹{there['fare']}<small>Sleeper ₹{sleeper['double']} to ₹{sleeper['single']}</small>" if sleeper
                     else f"Seat ₹{there['fare']}")

    rows = [
        ("Leaves " + A, f"{t['leave']}", there["leave"]),
        ("Reaches " + B, f"About {t['arrive']}<small>Next day</small>", f"{there['arrive']}<small>Next day</small>"),
        ("Journey time", t["duration"].capitalize(), there["duration"]),
        ("Your seat or berth", "Often waitlisted<small>General coaches are crowded</small>", "Confirmed when you book<small>Seats and sleeper berths</small>"),
        ("Washroom", "Yes", "Yes, a clean toilet"),
        ("Goes via", TRAIN_VIA, stop_text),
        ("Fare", "Sleeper class costs less than the bus<small>Check IRCTC</small>", bus_fare_cell),
    ]
    table = "\n".join(f"          <tr><td>{k}</td><td>{train}</td><td>{bus}</td></tr>" for k, train, bus in rows)

    faq_html, faq_data = faq_parts([
        (f"Which train goes from {A} to {B}?",
         f"The {t['train']} runs every day. It leaves {A} at about {t['leave']} and reaches {B} at about {t['arrive']} the next day. "
         "Check the current time on NTES or IRCTC, because the train often runs late."),
        ("My South Bihar Express ticket is waitlisted. What can I do?",
         f"Book the Zain AC sleeper bus. Your seat or sleeper berth is confirmed when you pay, and the e-ticket comes at once. "
         f"The bus leaves {A} at {there['leave']} and reaches {B} at {there['arrive']} the next day. Book online, or call or WhatsApp {{phone}}."),
        (f"Is the bus faster than the train from {A} to {B}?",
         f"Yes. The bus takes {there['duration']}. The {t['train']} takes {t['duration']}. "
         f"The bus leaves {A} {gap_text} than the train."),
        ("Does the South Bihar Express stop at Gaya, Gumla or Simdega?",
         f"No. The train goes via {TRAIN_VIA}. The Zain bus stops at {stop_text}."),
        ("When is the train hardest to book?",
         "Before Chhath Puja, Diwali and Holi, and in the summer holidays. Then the train fills weeks before the trip. Book the bus early for these dates too."),
    ])

    body = f"""  <div class="wrap">
    <p class="crumbs"><a href="/">Home</a> › {label}</p>
    <div class="hero">
      <h1>{label}</h1>
      <p class="lead">Train ticket waitlisted, or the coach too crowded? The Zain AC sleeper bus leaves {A} every day at {there['leave']} and reaches {B} at {there['arrive']}. Your seat or berth is confirmed when you book. {fare_text(a, b)}</p>
      <div class="cta"><a class="pill" href="{escape(seats)}">See seats</a><a class="wa" href="{escape(wa)}">{WA_ICON}Book on WhatsApp</a><a class="wa wide-only" href="tel:{PHONE}">{CALL_ICON}{PHONE_TEXT}</a></div>
    </div>
  </div>

  <section>
    <div class="wrap">
      <h2>South Bihar Express or the Zain bus</h2>
      <table class="compare">
        <thead><tr><th></th><th>{t['train']}</th><th>Zain AC sleeper bus</th></tr></thead>
        <tbody>
{table}
        </tbody>
      </table>
      <p class="note">Train times are from public timetables and can change. Check NTES or IRCTC before you travel.</p>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>Take the bus when</h2>
      <ul class="list">
        <li><b>Your train ticket is waitlisted or RAC</b> <span>· the bus seat is yours when you pay</span></li>
        <li><b>You travel before Chhath, Diwali or Holi</b> <span>· the train is full weeks before</span></li>
        <li><b>You want to lie flat, but no berth is free on the train</b> <span>· the bus has 22 sleeper berths</span></li>
        <li><b>You do not want a crowded coach</b> <span>· one passenger for each seat or berth, AC, a washroom on board</span></li>
        <li><b>You start or end at {stop_or}</b> <span>· the train does not stop there</span></li>
      </ul>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>Take the train when</h2>
      <ul class="list">
        <li><b>You have a confirmed berth</b> <span>· sleeper class costs less than the bus</span></li>
        <li><b>You travel via {TRAIN_VIA}</b> <span>· the bus does not go there</span></li>
      </ul>
    </div>
  </section>

  <section class="faq">
    <div class="wrap">
      <h2>Questions</h2>
{faq_html}
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2 lang="hi">ट्रेन वेटिंग में है? {TOWNS[a][3]} से {TOWNS[b][3]} एसी बस</h2>
      <p class="hindi" lang="hi">साउथ बिहार एक्सप्रेस का टिकट वेटिंग में है या डिब्बे में बहुत भीड़ है? ज़ैन बस की एसी स्लीपर बस रोज़ {TOWNS[a][3]} से {hindi_time(there['leave'])} चलती है और अगले दिन {hindi_time(there['arrive'])} {TOWNS[b][3]} पहुँचती है। बुक करते ही सीट या बर्थ पक्की। {hindi_fare(a, b)} टिकट ऑनलाइन बुक करें, या <a href="tel:{PHONE}">{PHONE_TEXT}</a> पर फ़ोन या व्हाट्सऐप करें।</p>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>More routes</h2>
      <ul class="links">
{more_links(path)}
      </ul>
    </div>
  </section>"""

    json_ld = [
        breadcrumb(path, label),
        {
            "@type": "BusTrip", "@id": f"{SITE}/{path}/#trip", "name": f"{A} to {B} AC sleeper bus",
            "provider": {"@id": f"{SITE}/#business"},
            "departureTime": iso_time(there["leave"]), "arrivalTime": iso_time(there["arrive"]),
            "description": f"Daily {BUS_KIND} from {A} to {B}, a confirmed seat or berth when a train ticket is waitlisted. The trip takes {there['duration']}.",
            "offers": offers(a, b, SITE + seats),
        },
        faq_data,
    ]
    title = f"{A} to {B} Train or Bus: South Bihar Express | Zain"
    description = (f"Train waitlisted? The Zain AC sleeper bus leaves {A} daily at {there['leave']} and reaches {B} at {there['arrive']}. "
                   f"Confirmed seat or berth from ₹{there['fare']}, with a washroom.")
    nav_book = nav_contact(escape(wa)) + f'<a class="pill" href="{escape(seats)}">Book</a>'
    bar = (f'<a class="pill" href="{escape(seats)}">Book ticket</a>\n'
           f'  <a class="ghost" href="tel:{PHONE}" aria-label="Call">{CALL_ICON}<span>Call</span></a>\n'
           f'  <a class="ghost" href="{escape(wa)}" aria-label="Book on WhatsApp">{WA_ICON}<span>WhatsApp</span></a>')
    return path, page(path, title, description, json_ld, nav_book, body, bar)


def hire_page(h):
    path = h["slug"]
    wa = whatsapp(HIRE_WHATSAPP, f"Hi, I want to {'reserve a bus' if 'bus' in path else 'hire a car'}.\n\nDate:\nRoute:\nGroup size:")
    faq_html, faq_data = faq_parts(h["faq"])
    vehicles = "\n".join(f"        <li><b>{kind}</b> <span>· {detail}</span></li>" for kind, detail in h["vehicles"])
    other_path, other_label = h["other"]
    body = f"""  <div class="wrap">
    <p class="crumbs"><a href="/">Home</a> › {h['h1']}</p>
    <div class="hero">
      <h1>{h['h1']}</h1>
      <p class="lead">{h['lead']}</p>
      <div class="cta"><a class="pill" href="tel:{PHONE}">Call {PHONE_TEXT}</a><a class="wa" href="{wa}">{WA_ICON}WhatsApp</a></div>
    </div>
  </div>

  <section>
    <div class="wrap">
      <h2>Vehicles</h2>
      <ul class="list">
{vehicles}
      </ul>
      <a class="more" href="/{other_path}/">{other_label}</a>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>What we hire for</h2>
      <ul class="list">
        <li><b>Weddings</b></li>
        <li><b>Tours</b></li>
        <li><b>Pilgrimages</b></li>
        <li><b>Corporate trips</b></li>
      </ul>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>Staff transport for companies</h2>
      <p>Does your company need a bus for its staff all year? We do that on a yearly contract.</p>
      <a class="more" href="/{CONTRACT_PAGE['slug']}/">See staff transport contracts</a>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>How to get a price</h2>
      <p>Call or WhatsApp <a href="tel:{PHONE}">{PHONE_TEXT}</a>. Tell us the date, the route and the group size. We reply with a price.</p>
    </div>
  </section>

  <section class="faq">
    <div class="wrap">
      <h2>Questions</h2>
{faq_html}
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2 lang="hi">{'राउरकेला में बस बुकिंग' if 'bus' in path else 'राउरकेला में कार बुकिंग'}</h2>
      <p class="hindi" lang="hi">{h['hindi'].replace('{phone}', f'<a href="tel:{PHONE}">{PHONE_TEXT}</a>')}</p>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>Bus tickets</h2>
      <ul class="links">
{more_links(path)}
      </ul>
    </div>
  </section>"""
    json_ld = [
        breadcrumb(path, h["h1"]),
        {
            "@type": "Service", "@id": f"{SITE}/{path}/#service", "name": h["h1"], "serviceType": h["service"],
            "description": h["description"], "provider": {"@id": f"{SITE}/#business"},
            "areaServed": {"@type": "City", "name": "Rourkela"},
            "availableChannel": {"@type": "ServiceChannel", "servicePhone": PHONE},
        },
        faq_data,
    ]
    nav_book = nav_contact(wa, call=False) + f'<a class="pill" href="tel:{PHONE}">Call</a>'
    bar = (f'<a class="pill" href="tel:{PHONE}">Call for a price</a>\n'
           f'  <a class="ghost" href="{wa}" aria-label="WhatsApp">{WA_ICON}<span>WhatsApp</span></a>')
    return path, page(path, h["title"], h["description"], json_ld, nav_book, body, bar, HIRE_SHARE)


def contract_page():
    c = CONTRACT_PAGE
    path = c["slug"]
    wa = escape(whatsapp(HIRE_WHATSAPP, CONTRACT_MESSAGE))
    mail = escape(f"mailto:{EMAIL}?" + urlencode({"subject": "Yearly staff transport contract", "body": CONTRACT_MESSAGE}, quote_via=quote))
    faq_html, faq_data = faq_parts(c["faq"])
    # The name is next to the logo, so the logo has an empty alt text and screen readers say the name once.
    clients = "\n".join(
        "        <li>" + (f'<svg class="client-i" viewBox="0 0 24 24" aria-hidden="true"><path d="{CLIENT_ICONS[logo]}" /></svg>' if logo in CLIENT_ICONS
                         else f'<img src="/clients/{logo}" alt="" width="64" height="64" loading="lazy" />')
        + f"<div><b>{escape(client)}</b><span>{escape(detail)}</span></div></li>" for client, detail, logo in CLIENTS)
    links = [(h["slug"], h["h1"]) for h in HIRE_PAGES] + [(slug(a, b), f"{name(a)} to {name(b)} bus") for a, b in ROUTE_PAGES[:2]]
    link_items = "\n".join(f'        <li><a href="/{to}/">{label}</a></li>' for to, label in links)
    body = f"""  <div class="wrap">
    <p class="crumbs"><a href="/">Home</a> › {c['label']}</p>
    <div class="hero">
      <h1>{c['h1']}</h1>
      <p class="lead">{c['lead']}</p>
      <div class="cta"><a class="pill" href="tel:{PHONE}">Call {PHONE_TEXT}</a><a class="wa" href="{wa}">{WA_ICON}WhatsApp</a><a class="wa" href="{mail}">{MAIL_ICON}Email us</a></div>
    </div>
    <picture class="photo"><source srcset="/photos/fleet.avif" type="image/avif" /><img src="/photos/fleet.jpg" alt="Four Zain buses parked side by side" width="1600" height="1131" /></picture>
  </div>

  <section>
    <div class="wrap">
      <h2>Clients</h2>
      <ul class="clients">
{clients}
      </ul>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>Buses for your staff</h2>
      <ul class="list">
        <li><b>AC buses</b> <span>· 20 to 50 seats</span></li>
        <li><b>Non-AC buses</b> <span>· 20 to 50 seats</span></li>
      </ul>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>How to start a contract</h2>
      <ol class="list steps">
        <li><b>Send us the details.</b> <span>The number of staff, the pickup area, the work site, the shift times and the start date.</span></li>
        <li><b>Discuss the route and the price.</b> <span>A person answers on <a href="tel:{PHONE}">{PHONE_TEXT}</a>.</span></li>
        <li><b>Agree the contract.</b> <span>It runs for at least one year.</span></li>
      </ol>
      <div class="cta"><a class="pill" href="tel:{PHONE}">Call {PHONE_TEXT}</a><a class="wa" href="{wa}">{WA_ICON}Send the details on WhatsApp</a></div>
    </div>
  </section>

  <section class="faq">
    <div class="wrap">
      <h2>Questions</h2>
{faq_html}
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2 lang="hi">राउरकेला में स्टाफ बस</h2>
      <p class="hindi" lang="hi">{c['hindi'].replace('{phone}', f'<a href="tel:{PHONE}">{PHONE_TEXT}</a>')}</p>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>Other services</h2>
      <ul class="links">
{link_items}
      </ul>
    </div>
  </section>"""
    json_ld = [
        breadcrumb(path, c["label"]),
        {
            "@type": "Service", "@id": f"{SITE}/{path}/#service", "name": c["label"], "alternateName": "Employee transport in Rourkela",
            "serviceType": "Employee transportation", "description": c["description"], "provider": {"@id": f"{SITE}/#business"},
            "areaServed": {"@type": "City", "name": "Rourkela"},
            "audience": {"@type": "BusinessAudience", "audienceType": "Companies that need staff transport"},
            "availableChannel": {"@type": "ServiceChannel", "servicePhone": PHONE},
        },
        faq_data,
    ]
    nav_book = nav_contact(wa, call=False) + f'<a class="pill" href="tel:{PHONE}">Call</a>'
    bar = (f'<a class="pill" href="tel:{PHONE}">Call for a contract</a>\n'
           f'  <a class="ghost" href="{wa}" aria-label="WhatsApp">{WA_ICON}<span>WhatsApp</span></a>')
    return path, page(path, c["title"], c["description"], json_ld, nav_book, body, bar, HIRE_SHARE)


# The Zain bus from above, as on the home page map, turned to drive to the right.
DRIVE = """<template id="drive"><div class="drive" aria-hidden="true"><i class="dawn"></i><i class="stars"></i><i class="road"></i><div class="lane"><svg viewBox="-32 -14 64 28" width="96" height="42"><g transform="rotate(90)"><path class="beam" d="M-9.5 -30-26 -92H26L9.5 -30Z" fill="url(#beam)" /><rect x="-13.5" y="-25" width="2.5" height="5" rx="1.2" fill="#2a2c31" /><rect x="11" y="-25" width="2.5" height="5" rx="1.2" fill="#2a2c31" /><rect x="-11" y="-30" width="22" height="60" rx="5.5" fill="#17181c" stroke="#fff" stroke-opacity=".3" stroke-width=".7" /><path d="M-8.6 -27.5h17.2a1.5 1.5 0 0 1 1.4 2l-1.6 5.5H-8.6l-1.4-5.5a1.5 1.5 0 0 1 1.4-2Z" fill="#46505f" /><rect x="-5.5" y="-18" width="11" height="6" rx="1.4" fill="#2e3035" stroke="#4a4d55" stroke-width=".5" /><text transform="translate(0 6) rotate(-90)" text-anchor="middle" dominant-baseline="central" fill="#d2b673" font-size="10" font-weight="700" letter-spacing="1.5">ZAIN</text><path d="M-8.4 -17V25M8.4 -17V25" stroke="#d2b673" stroke-opacity=".75" stroke-width=".8" fill="none" /><rect x="-9.4" y="-31" width="5" height="2" rx="1" fill="#fffbe8" /><rect x="4.4" y="-31" width="5" height="2" rx="1" fill="#fffbe8" /><rect x="-9.6" y="28.4" width="4" height="1.5" rx=".7" fill="#ff5a4d" /><rect x="5.6" y="28.4" width="4" height="1.5" rx=".7" fill="#ff5a4d" /></g><defs><linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff3c4" stop-opacity=".75" /><stop offset="1" stop-color="#fff3c4" stop-opacity="0" /></linearGradient></defs></svg></div><svg class="tick" viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="21" /><path pathLength="1" d="m13 22.5 6.2 6.2L31.5 16" /></svg></div></template>"""


def book_page():
    path, label = "book", "Book a ticket"
    wa = escape(whatsapp(TICKET_WHATSAPP, "Hi, I want to book a ticket."))
    towns = json.dumps({key: town[0] for key, town in TOWNS.items()})
    other_ways = (f'<a class="wa" href="{wa}">{WA_ICON}Book on WhatsApp</a><a class="wa" href="tel:{PHONE}">{CALL_ICON}{PHONE_TEXT}</a>')
    body = f"""  <div class="wrap book">
    <p class="error" id="error" role="alert"></p>

    <noscript><style>#step-seats, #find {{ display: none; }}</style><div class="hero"><h1>Book your bus ticket</h1><p class="lead">This page needs JavaScript. You can book another way.</p><div class="cta"><a class="pill" href="{BACKUP_BOOKING}">Open the simple booking page</a>{other_ways}</div></div></noscript>

    <div id="step-seats" class="step">
      <h1 tabindex="-1">Book your bus ticket</h1>
      <button class="kept" id="kept" type="button" hidden><span id="kept-text"></span></button>
      <div class="towns">
        <label class="field"><span>From</span><select id="from"></select></label>
        <button class="swap" id="swap" type="button" aria-label="Swap from and to"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.5h11M10 2.5l3 3-3 3M14 10.5H3M6 7.5l-3 3 3 3" /></svg></button>
        <label class="field"><span>To</span><select id="to"></select></label>
      </div>
      <div class="days" id="days" role="group" aria-label="Day of travel"></div>
      <div id="buses" aria-live="polite"></div>
      <div id="seat-box" hidden>
        <h2>Choose your seats</h2>
        <div class="segments decks" id="decks" role="group" aria-label="Deck"><button type="button">Lower deck</button><button type="button">Upper deck</button></div>
        <div id="seat-map"></div>
      </div>
    </div>

    <div id="step-details" class="step" hidden>
      <h2 tabindex="-1">Your details</h2>
      <p class="quiet" id="trip-line"></p>
      <form id="details-form">
        <label class="field"><span>Mobile number</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="16" required /></label>
        <label class="field"><span>Name</span><input name="name" autocomplete="name" maxlength="80" required /></label>
        <label class="field" id="boarding-row"><span>Boarding point</span><select name="boarding"></select></label>
        <div id="passengers"></div>
        <label class="field"><span>Promo code (optional)</span><input name="promo" autocomplete="off" autocapitalize="characters" maxlength="40" /></label>
        <div class="offers" id="offers"></div>
        <p class="quiet" id="promo-note" role="status"></p>
        <details id="policy"><summary>Cancellation</summary><p id="policy-text"></p></details>
        <button class="vh" type="submit" tabindex="-1" aria-hidden="true">Book</button>
      </form>
    </div>

    <div id="step-ticket" class="step" hidden>
      <h2 id="ticket-title" tabindex="-1"></h2>
      <div id="ticket"></div>
    </div>

    <div id="step-closed" class="step" hidden>
      <h1 id="closed-title" tabindex="-1">Online booking is closed now</h1>
      <p class="lead" id="closed-text">Ask us for a ticket on WhatsApp, or call.</p>
      <div class="cta">{other_ways}<button class="wa" id="closed-again" type="button">Try again</button><a class="more" href="{BACKUP_BOOKING}">Other booking page</a></div>
    </div>

    <details class="find" id="find">
      <summary>Find my ticket</summary>
      <form id="find-form">
        <label class="field"><span>PNR</span><input name="pnr" autocomplete="off" autocapitalize="characters" maxlength="10" required /></label>
        <label class="field"><span>Mobile number</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="16" required /></label>
        <button class="pill" type="submit">Open ticket</button>
      </form>
    </details>
  </div>

  <div class="action" id="action" hidden><div class="wrap"><p><b id="sum"></b><span id="sum-note"></span></p><button class="pill" id="next" type="button">Continue</button></div></div>

  <dialog class="install-tip" id="cancel" aria-labelledby="cancel-h">
    <h2 id="cancel-h">Cancel this ticket?</h2>
    <p id="cancel-text"></p>
    <div class="cta"><button type="button" id="cancel-no">Keep the ticket</button><button type="button" id="cancel-yes" class="plain">Cancel the ticket</button></div>
  </dialog>"""
    nav_book = nav_contact(wa) + f'<a class="wa home" href="/">{HOME_ICON}Home</a>'
    bar = (f'<a class="wa" href="{wa}">{WA_ICON}WhatsApp</a>\n'
           f'  <a class="wa" href="tel:{PHONE}">{CALL_ICON}Call</a>')
    head = f'<link rel="stylesheet" href="/book.css" />\n<link rel="preconnect" href="{FLEET_MANAGER}" crossorigin />\n<link rel="preload" href="{FLEET_MANAGER}/static/js/seat-map.js" as="script" />'
    scripts = f'\n{DRIVE}\n<script type="application/json" id="towns">{towns}</script>\n<script src="/book.js" defer></script>'
    return path, page(path, "Book Rourkela to Patna Bus Tickets Online | Zain Bus",
                      "Book Zain AC sleeper bus tickets between Rourkela, Gaya and Patna. Choose your day and seat, pay by UPI or card, and get your e-ticket at once.",
                      [breadcrumb(path, label)], nav_book, body, bar, head="\n" + head, scripts=scripts)


def sitemap(paths):
    today = date.today().isoformat()
    urls = [("", "1.0")] + [(p + "/", "0.8") for p in paths]
    items = "".join(
        f"  <url>\n    <loc>{SITE}/{p}</loc>\n    <lastmod>{today}</lastmod>\n    <priority>{priority}</priority>\n  </url>\n"
        for p, priority in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{items}</urlset>\n'


def main():
    pages = ([book_page()] + [route_page(a, b) for a, b in ROUTE_PAGES] + [train_page(t) for t in TRAIN_PAGES]
             + [hire_page(h) for h in HIRE_PAGES] + [contract_page()])
    for path, html in pages:
        (ROOT / path).mkdir(exist_ok=True)
        (ROOT / path / "index.html").write_text(html)
        print("wrote", f"{path}/index.html")
    (ROOT / "sitemap.xml").write_text(sitemap([path for path, _ in pages]))
    print("wrote sitemap.xml")


if __name__ == "__main__":
    main()
