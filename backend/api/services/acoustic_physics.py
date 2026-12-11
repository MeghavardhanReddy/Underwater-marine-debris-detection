"""
Acoustic Physics & Trigonometric Shadow Profiling Module.
SIH Problem Statement ID: 26057

Calculates object physical geometry and height off the seabed
using Side-Scan Sonar (SSS) acoustic shadow formulas:
    H_obj = (L_s * H_t) / (R_s + L_s)

Where:
    - H_obj : Deduced height of object off seabed (meters)
    - L_s   : Acoustic shadow projection length on seabed (meters)
    - H_t   : Sonar sensor (Towfish) altitude above seabed (meters)
    - R_s   : Slant range to outer boundary of acoustic shadow (meters)

IMPORTANT NOTE ON SENSOR ASSUMPTIONS:
Side-scan sonar imagery (.png/.jpg) lacks raw telemetry packets (e.g. bathymetric
altitude from echosounders or gyro heading). Until raw XTF/sensor streams are integrated,
hydrographic parameters (pixel resolution, towfish altitude, slant range, and shadow ratio)
are documented as assumed baseline defaults.
"""

import math
from typing import Dict, Any


# Assumed Hydrographic Physics Parameters (Side-Scan Sonar Baselines)
ASSUMED_SWATH_RESOLUTION_M_PX = 0.08       # meters per pixel (typical 360 kHz SSS)
ASSUMED_TOWFISH_ALTITUDE_M = 12.5          # meters above seabed (Ht)
ASSUMED_SLANT_RANGE_M = 42.0               # meters slant range (Rs)
ASSUMED_SHADOW_LENGTH_MULTIPLIER = 1.45    # estimated shadow-to-object ratio
ASSUMED_SHADOW_ANGLE = "042° True"         # estimated acoustic grazing vector angle
ASSUMED_MIN_OBJECT_HEIGHT_M = 0.45         # minimum physical relief profile floor (m)

# Backward-compatibility aliases for legacy imports
DEFAULT_SWATH_RESOLUTION = ASSUMED_SWATH_RESOLUTION_M_PX
DEFAULT_TOWFISH_ALTITUDE = ASSUMED_TOWFISH_ALTITUDE_M
DEFAULT_SLANT_RANGE = ASSUMED_SLANT_RANGE_M


def get_physics_assumptions(
    pixel_res: float = ASSUMED_SWATH_RESOLUTION_M_PX,
    towfish_alt: float = ASSUMED_TOWFISH_ALTITUDE_M,
    slant_range: float = ASSUMED_SLANT_RANGE_M,
    shadow_multiplier: float = ASSUMED_SHADOW_LENGTH_MULTIPLIER,
    shadow_angle: str = ASSUMED_SHADOW_ANGLE
) -> Dict[str, Any]:
    """
    Returns explicit metadata documenting all assumed acoustic parameters.
    """
    return {
        "is_assumed": True,
        "swath_resolution_m_px": pixel_res,
        "towfish_altitude_m": towfish_alt,
        "slant_range_m": slant_range,
        "shadow_length_multiplier": shadow_multiplier,
        "shadow_angle": shadow_angle,
        "source": "hydrographic-defaults",
        "description": "Acoustic parameters are assumed hydrographic baselines; not measured from sensor or XTF telemetry."
    }


def calculate_physical_dimensions(
    bbox: list[float],
    image_width: int,
    image_height: int,
    pixel_res: float = ASSUMED_SWATH_RESOLUTION_M_PX,
    towfish_alt: float = ASSUMED_TOWFISH_ALTITUDE_M,
    slant_range: float = ASSUMED_SLANT_RANGE_M,
    class_name: str = "Unknown"
) -> Dict[str, Any]:
    """
    Computes real-world physical metrics and acoustic shadow height.
    bbox format: [x1, y1, x2, y2]
    """
    x1, y1, x2, y2 = bbox
    pixel_w = max(1.0, float(x2 - x1))
    pixel_h = max(1.0, float(y2 - y1))

    # Metric dimensions in meters
    width_m = round(pixel_w * pixel_res, 2)
    length_m = round(pixel_h * pixel_res, 2)

    # Deduced acoustic shadow length on seabed (estimated via assumed multiplier)
    shadow_length_m = round(length_m * ASSUMED_SHADOW_LENGTH_MULTIPLIER, 2)

    # Calculate height off seabed using acoustic formula: H_obj = (Ls * Ht) / (Rs + Ls)
    height_m = round((shadow_length_m * towfish_alt) / (slant_range + shadow_length_m), 2)
    if height_m <= 0.1:
        height_m = ASSUMED_MIN_OBJECT_HEIGHT_M  # minimum physical relief profile

    # Estimated volumetric footprint (m^3)
    volume_m3 = round(width_m * length_m * height_m, 2)

    # Class-specific risk assessment and acoustic backscatter signatures
    lower_name = class_name.lower()
    if "container" in lower_name:
        category = "Metal Anomaly / Heavy Cargo"
        acoustic_sig = "Specular metallic reflection + sharp geometric shadow"
        risk_level = "MODERATE HAZARD"
        risk_details = "Navigational snag hazard for bottom-trawling gear; potential marine cargo leakage."
        backscatter_db = "+28.4 dB"
    elif "net" in lower_name or "ghost" in lower_name:
        category = "Synthetic Polymer Hazard"
        acoustic_sig = "High diffuse backscatter + tangled fibrous matrix"
        risk_level = "HIGH BIOLOGICAL HAZARD"
        risk_details = "Active ghost-fishing entangling benthic fauna; high entanglement risk to subsea ROVs."
        backscatter_db = "+19.6 dB"
    elif "pipe" in lower_name:
        category = "Subsea Infrastructure Anomaly"
        acoustic_sig = "Linear high-amplitude reflection with continuous shadow trace"
        risk_level = "CRITICAL INFRASTRUCTURE"
        risk_details = "Submerged pipeline unburial or free-spanning section detected."
        backscatter_db = "+24.8 dB"
    elif "crab" in lower_name or "pot" in lower_name:
        category = "Abandoned Fishing Gear"
        acoustic_sig = "Compact metallic grid signature with trailing shadow"
        risk_level = "LOW-MODERATE HAZARD"
        risk_details = "Benthic obstruction; marine mammal line entanglement hazard."
        backscatter_db = "+16.2 dB"
    else:
        category = "Unclassified Metallic / Benthic Debris"
        acoustic_sig = "Patchy irregular shadow with scattered speckle return"
        risk_level = "LOW HAZARD"
        risk_details = "Submerged scattered piping or ballast weight fragments."
        backscatter_db = "+14.2 dB"

    assumptions = get_physics_assumptions(
        pixel_res=pixel_res,
        towfish_alt=towfish_alt,
        slant_range=slant_range
    )

    return {
        "dimensions": {
            "length": length_m,
            "width": width_m,
            "height": height_m,
            "volume": volume_m3,
        },
        "shadow": {
            "length": shadow_length_m,
            "angle": ASSUMED_SHADOW_ANGLE,
        },
        "category": category,
        "acoustic_signature": acoustic_sig,
        "risk_level": risk_level,
        "risk_details": risk_details,
        "review_status": "Pending Marine Hydrographer Sign-off",
        "backscatter_db": backscatter_db,
        "assumptions_used": assumptions,
    }
