# Phase 8.60 — Final Model Comparison (`baseline` vs. `v2` vs. `v3` on `773`-Image `candidate_test`)

**Workspace:** `D:\SIH_26057_Release_Candidate`  
**Evaluation Set:** Recording-disjoint `candidate_test` (`773` images, `1,024` objects, `187` empty)  
**Source Data:** `aiml/outputs/evaluation/phase_8_60/phase_8_60_results.json`

## 1. Overall Test-Split Comparison

| Metric (`IoU=0.50` unless noted) | `baseline` (`3af90d00...`, `512`) *(699/773 leaked)* | `v2` (`d1f2992d...`, `640`) *(0/773 leaked)* | **`v3` (`da9f1bac...`, `640`, `cls=1.0`)** *(0/773 leaked)* |
|---|---:|---:|---:|
| **Ultralytics `mAP@0.50`** | `0.3227` | `0.2045` | **`0.3750`** |
| **Ultralytics `mAP@0.50:0.95`** | `0.1173` | `0.0660` | **`0.1316`** |
| **`conf=0.10` (`TP / FP / FN`)** | `552 / 1,315 / 472` | `279 / 819 / 745` | **`669 / 1,486 / 355`** |
| **`conf=0.10` (`P / R / F1`)** | `0.2957 / 0.5391 / 0.3819` | `0.2541 / 0.2725 / 0.2630` | **`0.3104 / 0.6533 / 0.4209`** |
| **`conf=0.10` Small Recall (`230`)** | `0.6783` | `0.5130` | **`0.6957`** |
| **`conf=0.25` (`TP / FP / FN`)** | `20 / 3 / 1,004` | `0 / 0 / 1,024` | **`194 / 186 / 830`** |
| **`conf=0.25` (`P / R / F1`)** | `0.8696 / 0.0195 / 0.0382` | `0.0000 / 0.0000 / 0.0000` | **`0.5105 / 0.1895 / 0.2764`** |
| **`conf=0.25` Small Recall (`230`)** | `0.0000` | `0.0000` | **`0.1043`** |

## 2. Per-Recording F1 Comparison (`candidate_test`)

| Recording (`Images / GT`) | `baseline` `0.10` / `0.25` | `v2` `0.10` / `0.25` | **`v3` `0.10` / `0.25`** |
|---|---:|---:|---:|
| **`Rec11` (`417 / 327`)** | `0.4237` / `0.1095` | `0.2572` / `0.0000` | **`0.4274` / `0.4476`** |
| **`Rec14` (`122 / 225`)** | `0.3126` / `0.0000` | `0.2065` / `0.0000` | **`0.3904` / `0.1176`** |
| **`Rec20` (`156 / 404`)** | `0.3653` / `0.0049` | `0.2777` / `0.0000` | **`0.4221` / `0.2081`** |
| **`Rec3` (`78 / 68`)** | `0.4686` / `0.0000` | `0.4364` / `0.0000` | **`0.4776` / `0.2651`** |

## 3. Conclusion
`crab_pot_v3` (`da9f1bac...`) outperforms both `v2` and the leaked `baseline` on `mAP@0.50` (`0.3750`), `mAP@0.50:0.95` (`0.1316`), `F1@0.10` (`0.4209`), `F1@0.25` (`0.2764`), small-object recall (`0.6957` at `0.10`), and every unseen recording (`Rec3`, `Rec11`, `Rec14`, `Rec20`), with **zero training leakage**.
