"""
Generate the 24x28 Steampunk Adventurer Player Texture Atlas (public/assets/player.png + player.json)
plus a 4x zoomed contact sheet (test-results/player-contact-sheet.png) for visual QA.

Design locked to the user's approved reference:
- Spiky tousled chestnut hair + dual golden brass goggles with teal lenses
- Teal adventuring jacket over cream tunic + leather belt with golden mini-wrench
- Dark leather gloves, khaki trousers, chunky adventurer boots, crisp 1px #241108 outline
"""

from __future__ import annotations
import json
from pathlib import Path
from PIL import Image, ImageDraw

FW, FH = 24, 28

PAL: dict[str, tuple[int, int, int, int]] = {
    ".": (0, 0, 0, 0),
    "K": (36, 17, 8, 255),        # crisp dark-chocolate outline & eyes
    "W": (255, 250, 232, 255),    # bright specular / flash
    # Spiky chestnut hair
    "1": (168, 92, 56, 255),      # hair highlight
    "2": (127, 60, 36, 255),      # hair mid
    "3": (82, 35, 22, 255),       # hair shadow
    # Brass goggles
    "g": (247, 208, 96, 255),     # gold rim bright
    "G": (198, 134, 42, 255),     # brass rim mid
    "q": (107, 212, 224, 255),    # teal glass lens bright
    "Q": (47, 110, 128, 255),     # teal glass lens dark
    "r": (61, 31, 20, 255),       # goggle leather strap
    # Skin
    "s": (251, 212, 180, 255),    # peach skin
    "S": (224, 163, 126, 255),    # skin shadow
    # Teal jacket & cream tunic
    "j": (60, 154, 168, 255),     # teal highlight
    "J": (37, 112, 130, 255),     # teal mid
    "t": (24, 75, 92, 255),       # teal shadow
    "c": (244, 234, 210, 255),    # cream undershirt
    "C": (210, 192, 162, 255),    # cream shade
    # Belt, leather gloves & golden wrench
    "l": (107, 56, 34, 255),      # leather mid
    "L": (70, 35, 22, 255),       # leather dark / gloves
    "w": (247, 204, 76, 255),     # golden wrench / buckle
    "y": (184, 122, 28, 255),     # golden wrench shade
    # Khaki trousers
    "p": (207, 168, 120, 255),    # khaki highlight
    "P": (166, 124, 82, 255),     # khaki mid
    "d": (120, 84, 53, 255),      # khaki shadow
    # Adventurer boots
    "b": (108, 60, 36, 255),      # boot mid
    "B": (64, 33, 20, 255),       # boot dark
}


def blank() -> list[list[str]]:
    return [["." for _ in range(FW)] for _ in range(FH)]


def stamp(grid: list[list[str]], lines: list[str], ox: int, oy: int, flip_x: bool = False) -> None:
    for r, raw in enumerate(lines):
        row = raw[::-1] if flip_x else raw
        y = oy + r
        if not (0 <= y < FH):
            continue
        for c, ch in enumerate(row):
            if ch == ".":
                continue
            x = ox + c
            if 0 <= x < FW:
                grid[y][x] = ch


def add_outline(grid: list[list[str]]) -> list[list[str]]:
    out = [row[:] for row in grid]
    for y in range(FH):
        for x in range(FW):
            if grid[y][x] != ".":
                continue
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < FW and 0 <= ny < FH and grid[ny][nx] != ".":
                    out[y][x] = "K"
                    break
    return out


def to_image(grid: list[list[str]]) -> Image.Image:
    outlined = add_outline(grid)
    img = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
    px = img.load()
    for y in range(FH):
        for x in range(FW):
            ch = outlined[y][x]
            if ch != ".":
                px[x, y] = PAL[ch]
    return img


# ---------------- HEAD PARTS (16 wide x 13 tall, stamped around ox=4, oy=1) ----------------

HEAD_DOWN = [
    "....1..12.......",
    "...1221221.1....",
    "..12222222221...",
    ".222gGG22gGG22..",
    "..rgqQgKKgqQgr..",
    ".3rgQQg22gQQgr3.",
    "..32GG2322GG23..",
    "...32s2222s23...",
    "...2ssKssKss2...",
    "....ssKssKss....",
    "....SssssssS....",
    ".....SSSSSS.....",
]

HEAD_DOWN_BLINK = [
    "....1..12.......",
    "...1221221.1....",
    "..12222222221...",
    ".222gWg22gWg22..",
    "..rgqQgKKgqQgr..",
    ".3rgQQg22gQQgr3.",
    "..32GG2322GG23..",
    "...32s2222s23...",
    "...2ssssssss2...",
    "....ssKssKss....",
    "....SssssssS....",
    ".....SSSSSS.....",
]

# 3/4 Down-Right (matches uploaded reference Row 1: spiky crown + dual angled goggles!)
HEAD_DR = [
    ".....1..12......",
    "...1221221......",
    "..1222222221....",
    ".3222gGG2gGG2...",
    ".22rgqQgKgqQgr..",
    ".32rgQQg2gQQgr..",
    "..322GG222GG2...",
    "...322s2222s2...",
    "...32ssKssKs2...",
    "....2ssKssKs....",
    ".....SsssssS....",
    "......SSSSS.....",
]

HEAD_DR_BLINK = [
    ".....1..12......",
    "...1221221......",
    "..1222222221....",
    ".3222gWg2gWg2...",
    ".22rgqQgKgqQgr..",
    ".32rgQQg2gQQgr..",
    "..322GG222GG2...",
    "...322s2222s2...",
    "...32sssssss2...",
    "....2ssKssKs....",
    ".....SsssssS....",
    "......SSSSS.....",
]

# Side Right profile (balanced horizontally around center x=8)
HEAD_RIGHT = [
    ".....1..12......",
    "....1221221.....",
    "...122222222....",
    "..3222222gGG2...",
    "..222rrrrgqQg...",
    "..322rrrrgQQg...",
    "...3222222GG2...",
    "....3222ss222...",
    "....322sssKs2...",
    ".....32sssKs....",
    "......2SsssS....",
    ".......SSSS.....",
]

HEAD_RIGHT_BLINK = [
    ".....1..12......",
    "....1221221.....",
    "...122222222....",
    "..3222222gWg2...",
    "..222rrrrgqQg...",
    "..322rrrrgQQg...",
    "...3222222GG2...",
    "....3222ss222...",
    "....322sssss2...",
    ".....32sssKs....",
    "......2SsssS....",
    ".......SSSS.....",
]

# Back Up (spiky tousled crown + back goggle strap)
HEAD_UP = [
    "....1..12.......",
    "...1221221.1....",
    "..12222222221...",
    ".3222221222223..",
    "..rrrrrrrrrrr...",
    ".3r222222222r3..",
    "..32222222223...",
    "...322222223....",
    "...332222233....",
    "....3322233.....",
    ".....33333......",
    "......SSS.......",
]

# 3/4 Up-Right (matches uploaded reference Row 4!)
HEAD_UR = [
    ".....1..12......",
    "...1221221......",
    "..1222222221....",
    ".32222222gGG....",
    ".222rrrrrgqQg...",
    ".322rrrrrgQQg...",
    "..32222222GG....",
    "...32222222s....",
    "...3322222ss....",
    "....332222s.....",
    ".....3333S......",
    "......SSS.......",
]


# ---------------- TORSO & ARMS PARTS (14 wide x 6 tall, stamped around ox=5, oy=14) ----------------

TORSO_DOWN = [
    "..jJJccJJj....",
    "..jJccCcJj....",
    "..tJccccJt....",
    "..LLlLLwLL....",
    "..L.lLLw.L....",
    "....PPyPP.....",
]

TORSO_DOWN_WALK_A = [
    ".jJJJccJJj....",
    ".jJJccCcJj....",
    ".LLJccccJt....",
    "..L.lLLwLL....",
    "....lLLw.L....",
    "....PPyPP.....",
]

TORSO_DOWN_WALK_B = [
    "..jJJccJJJj...",
    "..jJccCcJJj...",
    "..tJccccJLL...",
    "..LLlLLw.L....",
    "..L.lLLw......",
    "....PPyPP.....",
]

TORSO_DR = [
    "..jJJccJJj....",
    "..jJccCcJj....",
    ".tJJccccJt....",
    ".LLwlLLlLL....",
    "..LwlLLl.L....",
    "...yPPPPP.....",
]

TORSO_DR_WALK_A = [
    ".jJJJccJJj....",
    ".jJJccCcJJj...",
    ".LLJccccJLL...",
    "..LwlLLl..L...",
    "...wlLLl......",
    "...yPPPPP.....",
]

TORSO_DR_WALK_B = [
    "..jJJccJJj....",
    "..jJccCcJj....",
    "..tJccccJt....",
    "..LwlLLlLL....",
    "...wlLLl.L....",
    "...yPPPPP.....",
]

TORSO_RIGHT = [
    "...jJJcJj.....",
    "...jJJccj.....",
    "...tJJcJt.....",
    "...lLLwLL.....",
    "...lLLw.L.....",
    "...PPPyP......",
]

TORSO_RIGHT_WALK_A = [
    "..jJJJcJj.....",
    "..jJJJccJj....",
    "..LLJJcJLL....",
    "...lLLw..L....",
    "...lLLw.......",
    "...PPPyP......",
]

TORSO_RIGHT_WALK_B = [
    "...jJJcJj.....",
    "...jJJccj.....",
    "...tJLLJt.....",
    "...lLLwL......",
    "...lLLw.......",
    "...PPPyP......",
]

TORSO_UP = [
    "..jJJJJJJj....",
    "..jJJJJJJj....",
    "..tJJJJJJt....",
    "..LLlLLwLL....",
    "..L.lLLw.L....",
    "....PPyPP.....",
]

TORSO_UP_WALK_A = [
    ".jJJJJJJJj....",
    ".jJJJJJJJj....",
    ".LLJJJJJJt....",
    "..L.lLLwLL....",
    "....lLLw.L....",
    "....PPyPP.....",
]

TORSO_UP_WALK_B = [
    "..jJJJJJJJj...",
    "..jJJJJJJJj...",
    "..tJJJJJJLL...",
    "..LLlLLw.L....",
    "..L.lLLw......",
    "....PPyPP.....",
]

TORSO_UR = [
    "..jJJJJJJj....",
    "..jJJJJJJj....",
    ".tJJJJJJJt....",
    ".LLlLLwlLL....",
    "..LlLLwl.L....",
    "...PPyPPP.....",
]

TORSO_UR_WALK_A = [
    ".jJJJJJJJj....",
    ".jJJJJJJJJj...",
    ".LLJJJJJJLL...",
    "..LlLLwl..L...",
    "...lLLwl......",
    "...PPyPPP.....",
]

TORSO_UR_WALK_B = [
    "..jJJJJJJj....",
    "..jJJJJJJj....",
    "..tJJJJJJt....",
    "..LlLLwlLL....",
    "...lLLwl.L....",
    "...PPyPPP.....",
]


# ---------------- LEG PARTS (14 wide x 6 tall, stamped around ox=5, oy=20) ----------------

LEGS_FRONT_STAND = [
    "...PPd.dPP....",
    "...PPd.dPP....",
    "...dPd.dPd....",
    "...bbB.Bbb....",
    "..BBbb.bbBB...",
    "..............",
]

LEGS_FRONT_STEP_A = [
    "...PPd.dPP....",
    "...PPd.dPd....",
    "...bbB.bbB....",
    "..BBbb..BB....",
    "..............",
    "..............",
]

LEGS_FRONT_STEP_B = [
    "...PPd.dPP....",
    "...dPd.dPP....",
    "...Bbb.Bbb....",
    "...BB..bbBB...",
    "..............",
    "..............",
]

LEGS_DR_STAND = [
    "...pPP.PPd....",
    "...pPP.PPd....",
    "...PPd.dPd....",
    "...bbB.Bbb....",
    "...BBb.bbBB...",
    "..............",
]

LEGS_DR_STEP_A = [
    "..pPP...PPd...",
    ".pPP.....PPd..",
    ".bbB......bbB.",
    ".BB.......bBB.",
    "..............",
    "..............",
]

LEGS_DR_STEP_B = [
    "...PPd.pPP....",
    "...PPd..pPP...",
    "...Bbb...bbB..",
    "...BB....bBB..",
    "..............",
    "..............",
]

LEGS_SIDE_STAND = [
    "....pPPP......",
    "....pPPd......",
    "....PPdd......",
    "....bbBB......",
    "....BBbbb.....",
    "..............",
]

LEGS_SIDE_STEP_A = [
    "...pPP..PPd...",
    "..pPP....PPd..",
    "..bbB.....bbB.",
    "..BB......bBB.",
    "..............",
    "..............",
]

LEGS_SIDE_STEP_B = [
    "...PPd..pPP...",
    "..PPd....pPP..",
    "..Bbb.....bbB.",
    "..BB......bBB.",
    "..............",
    "..............",
]


# ---------------- SPECIAL ACTION POSES (SWING, BOW, ROLL, CAST, HURT, FISH) ----------------

TORSO_SWING_DOWN = [
    # 0: windup (right arm lifted)
    [
        ".LLJJccJJj....",
        ".jJJccCcJj....",
        "..tJccccJt....",
        "...llLLwLL....",
        "....lLLw.L....",
        "....PPyPP.....",
    ],
    # 1: forward strike lunge
    [
        "..jJJccJJJj...",
        "..jJccCcJJLL..",
        "..tJccccJt.L..",
        "..LLlLLw......",
        "...PlLLw......",
        "....PPyPP.....",
    ],
    # 2: follow-through
    [
        "..jJJccJJj....",
        "..jJccCcJj....",
        ".tJJccccJJLL..",
        ".LL.lLLw...L..",
        "....lLLw......",
        "....PPyPP.....",
    ],
]

TORSO_SWING_RIGHT = [
    # 0: windup arm pulled back (connected cleanly to teal shoulder)
    [
        "..LLjJJcJj....",
        "...jJJJccj....",
        "...tJJJcJt....",
        "...lLLwLL.....",
        "...lLLw.......",
        "...PPPyP......",
    ],
    # 1: full forward thrust/slash
    [
        "...jJJcJJj....",
        "...jJJccJJLL..",
        "...tJJcJt..L..",
        "...lLLw.......",
        "...lLLw.......",
        "...PPPyP......",
    ],
    # 2: follow-through lean
    [
        "...jJJcJj.....",
        "...jJJccJj....",
        "...tJJcJLL....",
        "...lLLw..L....",
        "...lLLw.......",
        "...PPPyP......",
    ],
]

TORSO_SWING_UP = [
    [
        ".LLJJJJJJj....",
        ".jJJJJJJJj....",
        "..tJJJJJJt....",
        "...llLLwLL....",
        "....lLLw.L....",
        "....PPyPP.....",
    ],
    [
        "..jJJJJJJLL...",
        "..jJJJJJJJj...",
        "..tJJJJJJt....",
        "..LLlLLw......",
        "....lLLw......",
        "....PPyPP.....",
    ],
    [
        "..jJJJJJJj....",
        "..jJJJJJJJj...",
        "..tJJJJJJLL...",
        "..LLlLLw..L...",
        "....lLLw......",
        "....PPyPP.....",
    ],
]

TORSO_BOW_RIGHT = [
    # 0: braced draw (front arm extended, rear arm pulling string)
    [
        "..jJJcJJJJLL..",
        ".LLJJccJjt....",
        "...tJJcJt.....",
        "...lLLw.......",
        "...lLLw.......",
        "...PPPyP......",
    ],
    # 1: release follow-through
    [
        "...jJJcJJJLL..",
        "..LLJccJjt....",
        "...tJJcJt.....",
        "...lLLw.......",
        "...lLLw.......",
        "...PPPyP......",
    ],
]

TORSO_BOW_DOWN = [
    [
        ".LLJJccJJJLL..",
        "..jJccCcJj....",
        "..tJccccJt....",
        "...llLLwll....",
        "....lLLw......",
        "....PPyPP.....",
    ],
    [
        "..jJJccJJj....",
        ".LLJccCcJLL...",
        "..tJccccJt....",
        "...llLLwll....",
        "....lLLw......",
        "....PPyPP.....",
    ],
]

TORSO_BOW_UP = [
    [
        ".LLJJJJJJJLL..",
        "..jJJJJJJj....",
        "..tJJJJJJt....",
        "...llLLwll....",
        "....lLLw......",
        "....PPyPP.....",
    ],
    [
        "..jJJJJJJj....",
        ".LLJJJJJJLL...",
        "..tJJJJJJt....",
        "...llLLwll....",
        "....lLLw......",
        "....PPyPP.....",
    ],
]

# Heroic Power-Up / Cast [B] & [V] poses (arms pulled in crouch -> thrown wide in burst -> heroic glow)
TORSO_CAST_FRONT = [
    # 0: crouch clench fists inward
    [
        "..jJJccJJj....",
        "..jJLLcLLj....",
        "..tJLLcLLt....",
        "...llLLwll....",
        "....lLLw......",
        "....PPyPP.....",
    ],
    # 1: power release arms wide + jacket flaring!
    [
        "LLjJJccJJjLL..",
        ".jJJccCcJJj...",
        ".tJJccccJJt...",
        "..lllLLwlll...",
        "....lLLw......",
        "...PPPyPPP....",
    ],
    # 2: glowing heroic stance
    [
        ".LLJJccJJLL...",
        "..jJccCcJj....",
        ".tJJccccJJt...",
        "..l.lLLw.l....",
        "....lLLw......",
        "...PPPyPPP....",
    ],
]

TORSO_CAST_BACK = [
    [
        "..jJJJJJJj....",
        "..jJJJJJJj....",
        "..tJJJJJJt....",
        "...llLLwll....",
        "....lLLw......",
        "....PPyPP.....",
    ],
    [
        "LLjJJJJJJjLL..",
        ".jJJJJJJJJj...",
        ".tJJJJJJJJt...",
        "..lllLLwlll...",
        "....lLLw......",
        "...PPPyPPP....",
    ],
    [
        ".LLJJJJJJLL...",
        "..jJJJJJJj....",
        ".tJJJJJJJJt...",
        "..l.lLLw.l....",
        "....lLLw......",
        "...PPPyPPP....",
    ],
]

# Tucked Somersault Roll frames (14x14 centered low around y=11..24)
ROLL_BALL_A = [
    "....122221....",
    "..122gGGg221..",
    ".22rgqQgqQr22.",
    ".22rgQQgQQr22.",
    ".322jJJJJj223.",
    ".3jjJccCcJjj3.",
    "..tJJlLLwJJt..",
    "..pPPllLLPPp..",
    "...pPPddPPp...",
    "....bbBBbb....",
    ".....BBBB.....",
]

ROLL_BALL_B = [
    "....BBBBBB....",
    "...bbPPPPbb...",
    "..pPPlLLwPPp..",
    ".tJJJccccJJJt.",
    ".jJJJccCcJJJj.",
    ".3222jJJj2223.",
    ".22rgQQgQQr22.",
    ".22rgqQgqQr22.",
    "..122gGGg221..",
    "...12222221...",
    ".....2222.....",
]


def compose_standard(
    head: list[str],
    torso: list[str],
    legs: list[str],
    *,
    flip_x: bool = False,
    head_dy: int = 0,
    torso_dy: int = 0,
    legs_dy: int = 0,
    head_dx: int = 0,
    torso_dx: int = 0,
) -> Image.Image:
    g = blank()
    # Center offsets: head (16w -> ox=4), torso (14w -> ox=5), legs (14w -> ox=5)
    hx = 4 + (-head_dx if flip_x else head_dx)
    tx = 5 + (-torso_dx if flip_x else torso_dx)
    stamp(g, legs, 5, 20 + legs_dy, flip_x=flip_x)
    stamp(g, torso, tx, 14 + torso_dy, flip_x=flip_x)
    stamp(g, head, hx, 2 + head_dy, flip_x=flip_x)
    return to_image(g)


def compose_roll(step: int, direction: str) -> Image.Image:
    flip = direction == "left"
    if step == 0:
        # Crouch tuck before somersault
        head = HEAD_RIGHT if direction in ("left", "right") else (HEAD_UP if direction == "up" else HEAD_DOWN)
        torso = TORSO_RIGHT if direction in ("left", "right") else (TORSO_UP if direction == "up" else TORSO_DOWN)
        legs = LEGS_SIDE_STAND if direction in ("left", "right") else LEGS_FRONT_STAND
        return compose_standard(head, torso, legs, flip_x=flip, head_dy=3, torso_dy=2, legs_dy=1)
    if step == 1:
        g = blank()
        stamp(g, ROLL_BALL_A, 5, 13, flip_x=flip)
        return to_image(g)
    if step == 2:
        g = blank()
        stamp(g, ROLL_BALL_B, 5, 12, flip_x=flip)
        return to_image(g)
    # step == 3: dynamic landing knee brace
    head = HEAD_RIGHT if direction in ("left", "right") else (HEAD_UP if direction == "up" else HEAD_DOWN)
    torso = TORSO_RIGHT_WALK_A if direction in ("left", "right") else (TORSO_UP_WALK_A if direction == "up" else TORSO_DOWN_WALK_A)
    legs = LEGS_SIDE_STEP_A if direction in ("left", "right") else LEGS_FRONT_STEP_A
    return compose_standard(head, torso, legs, flip_x=flip, head_dy=2, torso_dy=1, legs_dy=1)


def build_all_frames() -> dict[str, Image.Image]:
    frames: dict[str, Image.Image] = {}

    # 8-direction metadata: (head, head_blink, torso_stand, torso_a, torso_b, legs_stand, legs_a, legs_b, flip_x)
    dir_specs = {
        "down":       (HEAD_DOWN,  HEAD_DOWN_BLINK,  TORSO_DOWN,  TORSO_DOWN_WALK_A,  TORSO_DOWN_WALK_B,  LEGS_FRONT_STAND, LEGS_FRONT_STEP_A, LEGS_FRONT_STEP_B, False),
        "down_right": (HEAD_DR,    HEAD_DR_BLINK,    TORSO_DR,    TORSO_DR_WALK_A,    TORSO_DR_WALK_B,    LEGS_DR_STAND,    LEGS_DR_STEP_A,    LEGS_DR_STEP_B,    False),
        "down_left":  (HEAD_DR,    HEAD_DR_BLINK,    TORSO_DR,    TORSO_DR_WALK_A,    TORSO_DR_WALK_B,    LEGS_DR_STAND,    LEGS_DR_STEP_A,    LEGS_DR_STEP_B,    True),
        "right":      (HEAD_RIGHT, HEAD_RIGHT_BLINK, TORSO_RIGHT, TORSO_RIGHT_WALK_A, TORSO_RIGHT_WALK_B, LEGS_SIDE_STAND,  LEGS_SIDE_STEP_A,  LEGS_SIDE_STEP_B,  False),
        "left":       (HEAD_RIGHT, HEAD_RIGHT_BLINK, TORSO_RIGHT, TORSO_RIGHT_WALK_A, TORSO_RIGHT_WALK_B, LEGS_SIDE_STAND,  LEGS_SIDE_STEP_A,  LEGS_SIDE_STEP_B,  True),
        "up":         (HEAD_UP,    HEAD_UP,          TORSO_UP,    TORSO_UP_WALK_A,    TORSO_UP_WALK_B,    LEGS_FRONT_STAND, LEGS_FRONT_STEP_A, LEGS_FRONT_STEP_B, False),
        "up_right":   (HEAD_UR,    HEAD_UR,          TORSO_UR,    TORSO_UR_WALK_A,    TORSO_UR_WALK_B,    LEGS_DR_STAND,    LEGS_DR_STEP_A,    LEGS_DR_STEP_B,    False),
        "up_left":    (HEAD_UR,    HEAD_UR,          TORSO_UR,    TORSO_UR_WALK_A,    TORSO_UR_WALK_B,    LEGS_DR_STAND,    LEGS_DR_STEP_A,    LEGS_DR_STEP_B,    True),
    }

    # 1. Idle (8 dirs x 4 frames: stand, inhale bob, blink+glint, settle)
    # 2. Walk (8 dirs x 4 frames: step A, pass A, step B, pass B)
    for d, (h, hb, ts, ta, tb, ls, la, lb, fx) in dir_specs.items():
        frames[f"idle_{d}_0"] = compose_standard(h,  ts, ls, flip_x=fx, head_dy=0, torso_dy=0)
        frames[f"idle_{d}_1"] = compose_standard(h,  ts, ls, flip_x=fx, head_dy=1, torso_dy=0)
        frames[f"idle_{d}_2"] = compose_standard(hb, ts, ls, flip_x=fx, head_dy=1, torso_dy=0)
        frames[f"idle_{d}_3"] = compose_standard(h,  ts, ls, flip_x=fx, head_dy=0, torso_dy=0)

        frames[f"walk_{d}_0"] = compose_standard(h, ta, la, flip_x=fx, head_dy=1, torso_dy=1, legs_dy=1)
        frames[f"walk_{d}_1"] = compose_standard(h, ts, ls, flip_x=fx, head_dy=0, torso_dy=0, legs_dy=0)
        frames[f"walk_{d}_2"] = compose_standard(h, tb, lb, flip_x=fx, head_dy=1, torso_dy=1, legs_dy=1)
        frames[f"walk_{d}_3"] = compose_standard(h, ts, ls, flip_x=fx, head_dy=0, torso_dy=0, legs_dy=0)

    # 3. Swing / Tool Use (4 cardinals x 3 frames)
    swing_specs = {
        "down":  (HEAD_DOWN,  TORSO_SWING_DOWN,  LEGS_FRONT_STAND, LEGS_FRONT_STEP_A, False),
        "up":    (HEAD_UP,    TORSO_SWING_UP,    LEGS_FRONT_STAND, LEGS_FRONT_STEP_A, False),
        "right": (HEAD_RIGHT, TORSO_SWING_RIGHT, LEGS_SIDE_STAND,  LEGS_SIDE_STEP_A,  False),
        "left":  (HEAD_RIGHT, TORSO_SWING_RIGHT, LEGS_SIDE_STAND,  LEGS_SIDE_STEP_A,  True),
    }
    for d, (h, torsos, l_stand, l_step, fx) in swing_specs.items():
        frames[f"swing_{d}_0"] = compose_standard(h, torsos[0], l_stand, flip_x=fx, head_dy=0, torso_dy=0, head_dx=-1 if d in ("left", "right") else 0)
        frames[f"swing_{d}_1"] = compose_standard(h, torsos[1], l_step,  flip_x=fx, head_dy=1, torso_dy=1, legs_dy=1, head_dx=1 if d in ("left", "right") else 0)
        frames[f"swing_{d}_2"] = compose_standard(h, torsos[2], l_step,  flip_x=fx, head_dy=1, torso_dy=1, legs_dy=1)

    # 4. Bow Draw & Release (4 cardinals x 2 frames)
    bow_specs = {
        "down":  (HEAD_DOWN,  TORSO_BOW_DOWN,  LEGS_FRONT_STEP_A, False),
        "up":    (HEAD_UP,    TORSO_BOW_UP,    LEGS_FRONT_STEP_A, False),
        "right": (HEAD_RIGHT, TORSO_BOW_RIGHT, LEGS_SIDE_STEP_A,  False),
        "left":  (HEAD_RIGHT, TORSO_BOW_RIGHT, LEGS_SIDE_STEP_A,  True),
    }
    for d, (h, torsos, legs, fx) in bow_specs.items():
        frames[f"bow_{d}_0"] = compose_standard(h, torsos[0], legs, flip_x=fx, head_dy=1, torso_dy=1, legs_dy=1)
        frames[f"bow_{d}_1"] = compose_standard(h, torsos[1], legs, flip_x=fx, head_dy=0, torso_dy=0, legs_dy=1)

    # 5. Dodge Roll (4 cardinals x 4 frames)
    for d in ("down", "up", "left", "right"):
        for step in range(4):
            frames[f"roll_{d}_{step}"] = compose_roll(step, d)

    # 6. Power Cast [B] / [V] (front & back x 3 frames)
    for step in range(3):
        dy = 2 if step == 0 else (0 if step == 1 else 0)
        head_f = HEAD_DOWN_BLINK if step == 1 else HEAD_DOWN
        frames[f"cast_down_{step}"] = compose_standard(head_f, TORSO_CAST_FRONT[step], LEGS_FRONT_STEP_A if step == 1 else LEGS_FRONT_STAND, head_dy=dy, torso_dy=dy)
        frames[f"cast_up_{step}"] = compose_standard(HEAD_UP, TORSO_CAST_BACK[step], LEGS_FRONT_STEP_A if step == 1 else LEGS_FRONT_STAND, head_dy=dy, torso_dy=dy)

    # 7. Hurt / Flinch (2 frames)
    frames["hurt_0"] = compose_standard(HEAD_DOWN_BLINK, TORSO_CAST_FRONT[1], LEGS_FRONT_STEP_B, head_dy=1, torso_dy=1, head_dx=-1)
    frames["hurt_1"] = compose_standard(HEAD_DOWN, TORSO_DOWN, LEGS_FRONT_STEP_A, head_dy=2, torso_dy=1, head_dx=1)

    # 8. Fish (4 cardinals x 2 frames: cast forward / reel lean back)
    for d, (h, torsos, l_stand, l_step, fx) in swing_specs.items():
        frames[f"fish_{d}_0"] = compose_standard(h, torsos[1], l_stand, flip_x=fx, head_dy=1, torso_dy=1)
        frames[f"fish_{d}_1"] = compose_standard(h, torsos[0], l_step,  flip_x=fx, head_dy=0, torso_dy=0, legs_dy=1, head_dx=-1 if d in ("left", "right") else 0)

    return frames


def pack_atlas(frames: dict[str, Image.Image], out_png: Path, out_json: Path, preview_png: Path) -> None:
    names = list(frames.keys())
    cols = 12
    rows = (len(names) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * FW, rows * FH), (0, 0, 0, 0))
    atlas_frames: dict[str, dict] = {}

    for idx, name in enumerate(names):
        col = idx % cols
        row = idx // cols
        x, y = col * FW, row * FH
        sheet.paste(frames[name], (x, y))
        atlas_frames[name] = {
            "frame": {"x": x, "y": y, "w": FW, "h": FH},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": FW, "h": FH},
            "sourceSize": {"w": FW, "h": FH},
        }

    out_png.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_png)
    out_json.write_text(
        json.dumps(
            {
                "frames": atlas_frames,
                "meta": {
                    "image": out_png.name,
                    "format": "RGBA8888",
                    "size": {"w": sheet.width, "h": sheet.height},
                    "scale": "1",
                },
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    # Build a crisp 4x nearest-neighbor contact sheet over a subtle dark/light checkerboard
    scale = 4
    pad = 8
    cell_w = FW * scale + pad
    cell_h = FH * scale + pad + 14
    p_cols = 8
    p_rows = (len(names) + p_cols - 1) // p_cols
    preview = Image.new("RGBA", (p_cols * cell_w + pad, p_rows * cell_h + pad), (32, 28, 36, 255))
    draw = ImageDraw.Draw(preview)

    for idx, name in enumerate(names):
        c = idx % p_cols
        r = idx // p_cols
        bx = pad + c * cell_w
        by = pad + r * cell_h
        # Checkerboard box behind sprite
        for cy in range(0, FH * scale, 8):
            for cx in range(0, FW * scale, 8):
                col_c = (52, 48, 58, 255) if ((cx // 8 + cy // 8) % 2 == 0) else (68, 64, 76, 255)
                draw.rectangle([bx + cx, by + cy, bx + cx + 7, by + cy + 7], fill=col_c)
        zoomed = frames[name].resize((FW * scale, FH * scale), Image.Resampling.NEAREST)
        preview.alpha_composite(zoomed, (bx, by))
        draw.text((bx, by + FH * scale + 2), name, fill=(235, 224, 200, 255))

    preview_png.parent.mkdir(parents=True, exist_ok=True)
    preview.save(preview_png)
    print(f"Built {len(names)} frames -> {out_png} ({sheet.width}x{sheet.height}) + {out_json} + {preview_png}")


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    all_frames = build_all_frames()
    pack_atlas(
        all_frames,
        root / "public" / "assets" / "player.png",
        root / "public" / "assets" / "player.json",
        root / "test-results" / "player-contact-sheet.png",
    )
