"""Expected-goals features for one shot on goal.

Every feature is a plain formula over one shot_events row, so the API can compute the
same numbers in Java and run the trained trees on them. Change a feature here and the
Java scorer must change with it.
"""
import math

FEATURES = [
    "distance",            # feet from the attacked net (at x = +/-89, y = 0)
    "angle",               # degrees off the net's centre line; over 90 is behind the goal line
    "shot_snap", "shot_slap", "shot_backhand", "shot_tip_in", "shot_deflected", "shot_wrap_around",
    "shot_other",          # wrist is the baseline; poke, bat, between-legs, cradle and unknown are "other"
    "power_play",          # shooting team has more skaters
    "short_handed",        # shooting team has fewer skaters
    "extra_attacker",      # shooting team pulled its own goalie
    "overtime",
    "rebound",             # shooter's team shot (on goal, missed or blocked) at most 3 seconds earlier
    "rebound_angle_change",  # on rebounds, degrees the angle moved per second: the goalie had to move across
    "rush",                # at most 4 seconds after a play outside the shooter's offensive zone
    "prev_faceoff", "prev_hit", "prev_giveaway", "prev_takeaway",
    "prev_blocked_shot", "prev_missed_shot", "prev_shot_on_goal",  # baseline: other, or no previous play
    "prev_same_team",
    "seconds_since_previous",  # capped at 120; 120 when there was no previous play
    "movement_speed",      # feet per second from the previous play to the shot, capped at 100
]

SHOT_TYPES = {"snap": "shot_snap", "slap": "shot_slap", "backhand": "shot_backhand", "tip-in": "shot_tip_in",
              "deflected": "shot_deflected", "wrap-around": "shot_wrap_around"}
PREVIOUS_TYPES = {"faceoff": "prev_faceoff", "hit": "prev_hit", "giveaway": "prev_giveaway",
                  "takeaway": "prev_takeaway", "blocked-shot": "prev_blocked_shot",
                  "missed-shot": "prev_missed_shot", "shot-on-goal": "prev_shot_on_goal"}
SHOT_EVENTS = {"shot-on-goal", "missed-shot", "blocked-shot"}
BLUE_LINE_X = 25


def location(x, y, net_x):
    """Distance in feet and signed angle in degrees from the net at net_x (+89 or -89).
    The sign tells the two sides of the net apart; the angle feature uses its size."""
    in_front = (net_x - x) * (1 if net_x > 0 else -1)  # negative behind the goal line
    return math.hypot(in_front, y), math.degrees(math.atan2(y, in_front))


def strength(situation_code, shooter_is_away):
    """(shooter skaters, defender skaters, shooter goalie in net), or None for unusable codes."""
    if not situation_code or len(situation_code) != 4 or not situation_code.isdigit():
        return None
    away_goalie, away_skaters, home_skaters, home_goalie = (int(c) for c in situation_code)
    if shooter_is_away:
        return away_skaters, home_skaters, away_goalie == 1
    return home_skaters, away_skaters, home_goalie == 1


def is_modelled(shot):
    """Shots the model learns from and scores. Leaves out penalty shots (one skater against none),
    empty-net shots, and rows without the attacked net or a readable situation."""
    if shot["attacked_net_x"] is None:
        return False
    s = strength(shot["situation_code"], shot["shooter_is_away"])
    if s is None:
        return False
    shooter_skaters, defender_skaters, _ = s
    defending_goalie_in = shot["situation_code"][3 if shot["shooter_is_away"] else 0] == "1"
    return defending_goalie_in and min(shooter_skaters, defender_skaters) >= 3


def features(shot):
    """Feature values for one modelled shot, keyed by FEATURES."""
    net_x = shot["attacked_net_x"]
    distance, signed_angle = location(shot["x_coordinate"], shot["y_coordinate"], net_x)
    angle = abs(signed_angle)
    shooter_skaters, defender_skaters, shooter_goalie_in = strength(shot["situation_code"], shot["shooter_is_away"])
    f = dict.fromkeys(FEATURES, 0.0)
    f["distance"] = distance
    f["angle"] = angle
    if shot["shot_type"] != "wrist":
        f[SHOT_TYPES.get(shot["shot_type"] or "", "shot_other")] = 1.0
    # A pulled goalie's extra attacker is not a power play: compare skaters without it.
    skaters = shooter_skaters - (0 if shooter_goalie_in else 1)
    f["power_play"] = float(skaters > defender_skaters)
    f["short_handed"] = float(skaters < defender_skaters)
    f["extra_attacker"] = float(not shooter_goalie_in)
    f["overtime"] = float((shot["period"] or 0) >= 4)

    previous = shot["previous_event_type"]
    seconds = shot["seconds_since_previous"]
    if previous is None or seconds is None:
        f["seconds_since_previous"] = 120.0
        return f
    seconds = min(seconds, 120)
    same_team = bool(shot["previous_event_same_team"])
    if previous in PREVIOUS_TYPES:
        f[PREVIOUS_TYPES[previous]] = 1.0
    f["prev_same_team"] = float(same_team)
    f["seconds_since_previous"] = float(seconds)

    px, py = shot["previous_x_coordinate"], shot["previous_y_coordinate"]
    if px is None or py is None:
        return f
    f["movement_speed"] = min(math.hypot(shot["x_coordinate"] - px, shot["y_coordinate"] - py) / max(seconds, 1), 100.0)
    if previous in SHOT_EVENTS and same_team and seconds <= 3:
        f["rebound"] = 1.0
        _, previous_angle = location(px, py, net_x)
        # Signed, so a rebound across the crease counts the full swing.
        f["rebound_angle_change"] = abs(signed_angle - previous_angle) / max(seconds, 1)
    if seconds <= 4 and px * (1 if net_x > 0 else -1) < BLUE_LINE_X:
        f["rush"] = 1.0
    return f
