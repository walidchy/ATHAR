from __future__ import annotations

import math
from typing import Any, Dict, List


def validate_zellige_state(challenge_id: str, state: Dict[str, Any], hints_used: int = 0) -> Dict[str, Any]:
    """Deterministic geometric validation for Zellige Studio."""
    pieces: List[Dict[str, Any]] = state.get("pieces", [])
    symmetry_mode = state.get("symmetryMode", "4-fold")
    issues: List[str] = []
    checks: List[Dict[str, Any]] = []

    # Check 1: Minimum pieces placed
    min_pieces = 1 if challenge_id == "free" else (4 if challenge_id == "khatam-center" else 8)
    has_enough = len(pieces) >= min_pieces
    checks.append({
        "id": "piece_count",
        "label": f"At least {min_pieces} geometric piece(s) placed",
        "passed": has_enough,
        "detail": f"Currently placed: {len(pieces)}",
    })
    if not has_enough:
        issues.append(f"Place at least {min_pieces - len(pieces)} more geometric tile(s).")

    # Check 2: Overlap detection (Euclidean center distance < 14 grid units for non-star stacked centers)
    overlaps = 0
    for i in range(len(pieces)):
        for j in range(i + 1, len(pieces)):
            p1, p2 = pieces[i], pieces[j]
            dx = float(p1.get("x", 0)) - float(p2.get("x", 0))
            dy = float(p1.get("y", 0)) - float(p2.get("y", 0))
            dist = math.hypot(dx, dy)
            # Allow rotated khatam overlay (two squares at same center, 45 deg apart)
            is_khatam_pair = (
                p1.get("shape") == "square"
                and p2.get("shape") == "square"
                and abs(((float(p1.get("rotation", 0)) - float(p2.get("rotation", 0))) % 90) - 45) < 3
            )
            if dist < 12 and not is_khatam_pair:
                overlaps += 1
    checks.append({
        "id": "no_overlap",
        "label": "No unintended tile overlaps",
        "passed": overlaps == 0,
        "detail": "Clean spacing" if overlaps == 0 else f"{overlaps} overlapping pair(s) detected",
    })
    if overlaps > 0:
        issues.append(f"Resolve {overlaps} overlapping tile pair(s) by snapping them onto separate grid positions.")

    # Check 3: Color harmony (at least 2 traditional tones for challenges)
    colors = {p.get("color", "") for p in pieces if p.get("color")}
    has_palette = len(colors) >= (1 if challenge_id == "free" else 2)
    checks.append({
        "id": "color_palette",
        "label": "Uses balanced Zellige color harmony",
        "passed": has_palette,
        "detail": f"{len(colors)} distinct color(s) used",
    })
    if not has_palette:
        issues.append("Use at least two colors (e.g., cobalt blue and ivory or emerald green and ochre).")

    # Check 4: Challenge-specific geometric rule
    if challenge_id == "khatam-center":
        has_star = any(p.get("shape") in ("star8", "octagon") for p in pieces) or any(
            abs((float(p.get("rotation", 0)) % 90) - 45) < 3 for p in pieces
        )
        checks.append({
            "id": "khatam_geometry",
            "label": "Includes 8-point Khatam star or 45° rotated square geometry",
            "passed": has_star,
            "detail": "Star geometry present" if has_star else "Add a star8 piece or rotate a square by 45°",
        })
        if not has_star:
            issues.append("Include an 8-point star (Khatam) or rotate a square by 45° around the center.")
    elif challenge_id == "symmetry-rosette":
        sym_ok = symmetry_mode in ("4-fold", "8-fold") and len({p.get("shape") for p in pieces}) >= 2
        checks.append({
            "id": "rosette_symmetry",
            "label": "Combines 2+ shapes under 4-fold or 8-fold radial symmetry",
            "passed": sym_ok,
            "detail": f"Mode: {symmetry_mode}, shapes: {len({p.get('shape') for p in pieces})}",
        })
        if not sym_ok:
            issues.append("Enable 4-fold or 8-fold symmetry and combine at least 2 distinct shapes.")

    passed_checks = sum(1 for c in checks if c["passed"])
    base_score = (passed_checks / max(len(checks), 1)) * 100.0
    final_score = max(0.0, round(base_score - min(hints_used * 3, 15), 1))
    all_passed = all(c["passed"] for c in checks)

    return {
        "passed": all_passed,
        "score": final_score,
        "checks": checks,
        "issues": issues,
        "disclaimer": "Geometric design practice only — does not simulate physical tile cutting (menqach) or mortar installation.",
    }


def validate_woodworking_state(challenge_id: str, state: Dict[str, Any], hints_used: int = 0) -> Dict[str, Any]:
    """Deterministic assembly & measurement validation for Woodworking Studio."""
    parts: List[Dict[str, Any]] = state.get("parts", [])
    measurements: Dict[str, Any] = state.get("measurements", {})
    issues: List[str] = []
    checks: List[Dict[str, Any]] = []

    required_ids = ["tabletop", "leg-1", "leg-2", "leg-3", "leg-4", "rail-front", "rail-back"]
    placed_map = {p.get("id"): p for p in parts if isinstance(p, dict)}
    snapped_count = sum(1 for rid in required_ids if placed_map.get(rid, {}).get("snapped") is True)
    all_snapped = snapped_count == len(required_ids)

    checks.append({
        "id": "all_parts_snapped",
        "label": "All 7 stool components correctly snapped into place",
        "passed": all_snapped,
        "detail": f"{snapped_count}/{len(required_ids)} parts aligned",
    })
    if not all_snapped:
        missing = [rid for rid in required_ids if not placed_map.get(rid, {}).get("snapped")]
        issues.append(f"Align remaining component(s): {', '.join(missing[:4])}.")

    # Assembly sequence check: rails & legs must be snapped before tabletop finalizes or checked explicitly
    legs_ok = all(placed_map.get(f"leg-{i}", {}).get("snapped") for i in range(1, 5))
    rails_ok = bool(placed_map.get("rail-front", {}).get("snapped") and placed_map.get("rail-back", {}).get("snapped"))
    checks.append({
        "id": "frame_stability",
        "label": "4 legs braced by front and back stretcher rails",
        "passed": legs_ok and rails_ok,
        "detail": "Structural frame geometry complete" if (legs_ok and rails_ok) else "Legs and stretcher rails must all snap",
    })
    if not (legs_ok and rails_ok):
        issues.append("Complete the leg and stretcher rail frame before inspecting the tabletop.")

    # Measurement exercise check (default stool top: 60 cm × 40 cm = 2400 cm², volume at 3 cm thickness = 7200 cm³)
    if challenge_id in ("stool-assembly", "measurement-basics"):
        user_area = measurements.get("surfaceAreaCm2")
        area_ok = False
        if user_area is not None and str(user_area).strip() != "":
            try:
                area_ok = abs(float(user_area) - 2400.0) <= 25.0
            except ValueError:
                area_ok = False
        checks.append({
            "id": "surface_area",
            "label": "Correct tabletop surface area calculation (60 × 40 cm = 2400 cm²)",
            "passed": area_ok,
            "detail": f"Entered: {user_area} cm²" if user_area not in (None, "") else "Enter calculation in Measurement tab",
        })
        if not area_ok:
            issues.append("Calculate the tabletop area: length (60 cm) × width (40 cm) = 2400 cm².")

    passed_checks = sum(1 for c in checks if c["passed"])
    score = max(0.0, round((passed_checks / max(len(checks), 1)) * 100.0 - min(hints_used * 3, 15), 1))
    all_passed = all(c["passed"] for c in checks)

    return {
        "passed": all_passed,
        "score": score,
        "checks": checks,
        "issues": issues,
        "disclaimer": "Educational planning and spatial assembly simulation only — not structural engineering validation or power-tool safety certification.",
    }
