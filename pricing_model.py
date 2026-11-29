"""Unit-economics model for AURA Fashion. All money in INR. Prices are GST-inclusive (what the user pays)."""
FX = 100.0                 # ₹ per USD, conservative (market ~96.5 + card forex markup)
GST = 0.18                 # output GST on our services (price is inclusive)
PG = 0.0236                # Razorpay 2% + 18% GST
PG_SUB = PG + 0.009 * 1.18 # subscriptions add-on 0.9% + GST
ROUTE = 0.0025 * 1.18      # Route transfer fee on amount transferred to boutique
BUFFER = 0.03              # fraud, support, failed-job write-offs
MAX_BONUS = 0.15           # biggest wallet top-up bonus

def net_factor(pg=PG, bonus=MAX_BONUS):
    # rupees we keep per ₹1 charged, after GST, gateway, buffer, and worst-case wallet bonus
    return (1 - bonus) * (1 / (1 + GST) - pg - BUFFER)

# ---------- try-on jobs (worst case = most expensive allowed provider path) ----------
JOBS = {
    'generate': (15, 0.04 * FX + 0.5, 0.06 * FX + 0.5, 'sketch -> realistic garment, FLUX Kontext pro $0.04, cap $0.06'),
    'regen':    (9,  0.04 * FX + 0.5, 0.04 * FX + 0.5, 'regenerate one detail, $0.04'),
    'quick':    (6,  0.02 * FX + 0.5, 0.035 * FX + 0.5, 'cheapest hosted model, capped at $0.035; $0.02 at volume'),
    #            price, typical cost, worst cost, note
    'normal':   (9,  0.02 * FX + 0.5, 0.05 * FX + 0.5, 'budget model ($0.02) / fallback budget model (≤$0.05), never premium'),
    'dual':     (17, 2 * 0.02 * FX + 1, 2 * 0.05 * FX + 1, '2 generations + compositing'),
    'design':   (19, 0.075 * FX + 1, 0.075 * FX + 1, 'FASHN v1.6 $0.075, failed runs not billed'),
    'hd_max':   (29, 0.15 * FX + 1, 0.15 * FX + 1, 'FASHN Try-On Max $0.15'),
}
print('TRY-ON (per successful generation)')
print(f"{'mode':8} {'price':>6} {'keep(worst)':>11} {'cost typ':>9} {'cost worst':>10} {'profit typ':>10} {'profit worst':>12}")
for k, (p, ct, cw, n) in JOBS.items():
    keep_worst = p * net_factor()
    keep_typ = p * net_factor(bonus=0)
    print(f"{k:8} {p:>6} {keep_worst:>11.2f} {ct:>9.2f} {cw:>10.2f} {keep_typ - ct:>10.2f} {keep_worst - cw:>12.2f}   {n}")
    assert keep_worst - cw > 0, k
print('  old ₹2 normal keeps', round(2 * net_factor(bonus=0), 2), 'vs typical cost', JOBS['normal'][1], '-> LOSS')

# ---------- plans ----------
PLANS = {'creator': (199, 5, 0, 15), 'pro': (499, 15, 2, 40)}  # price, design try-ons, HD max, infra
print('\nPLANS (monthly, every included try-on used = worst case)')
for k, (p, n, hd, infra) in PLANS.items():
    keep = p * (1 / (1 + GST) - PG_SUB - BUFFER)
    cost = n * JOBS['design'][2] + hd * JOBS['hd_max'][2] + infra
    print(f"  {k:8} ₹{p}: keep {keep:.1f} - cost {cost:.1f} = profit {keep - cost:.1f}")
    assert keep - cost > 0

# ---------- marketplace ----------
RTW_COMM, CUSTOM_COMM = 0.15, 0.12
SHIP_WORST, SHIP_FEE, FREE_SHIP_ABOVE, MIN_ORDER = 110, 79, 1499, 499
print('\nREADY-TO-WEAR ORDER (platform pays gateway; shipping worst ₹110)')
for order in (499, 999, 1499, 3499, 6999):
    ship_collected = 0 if order >= FREE_SHIP_ABOVE else SHIP_FEE
    paid = order + ship_collected
    comm = order * RTW_COMM            # GST on commission is charged to the boutique on top
    profit = comm + ship_collected / (1 + GST) - paid * PG - (order - comm) * ROUTE - SHIP_WORST
    print(f"  order ₹{order}: profit ₹{profit:.1f}")
    assert profit > 0

print('\nCUSTOM STITCHING (escrow, 3 milestone transfers)')
for quote in (999, 2500, 13500, 50000):
    comm = quote * CUSTOM_COMM
    profit = comm - quote * PG - (quote - comm) * ROUTE - quote * 0.015  # 1.5% dispute/support buffer
    print(f"  quote ₹{quote}: profit ₹{profit:.1f} ({profit / quote:.1%})")
    assert profit > 0
