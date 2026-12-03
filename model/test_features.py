"""python3 -m unittest discover model"""
import math
import unittest

from features import features, is_modelled


def shot(**overrides):
    base = {"x_coordinate": 79, "y_coordinate": 0, "attacked_net_x": 89, "shot_type": "wrist", "period": 2,
            "situation_code": "1551", "shooter_is_away": False, "previous_event_type": "faceoff",
            "previous_event_same_team": True, "previous_x_coordinate": 69, "previous_y_coordinate": 22,
            "seconds_since_previous": 20}
    base.update(overrides)
    return base


class FeatureTest(unittest.TestCase):
    def test_measures_distance_and_angle_from_the_attacked_net(self):
        f = features(shot(x_coordinate=-79, y_coordinate=10, attacked_net_x=-89))
        self.assertAlmostEqual(f["distance"], math.hypot(10, 10))
        self.assertAlmostEqual(f["angle"], 45)
        self.assertGreater(features(shot(x_coordinate=95, y_coordinate=5))["angle"], 90)  # behind the net

    def test_reads_strength_from_the_shooting_teams_side(self):
        # Away team (shooter) has 5 skaters against 4: a power play.
        self.assertEqual(features(shot(situation_code="1541", shooter_is_away=True))["power_play"], 1.0)
        self.assertEqual(features(shot(situation_code="1541", shooter_is_away=False))["short_handed"], 1.0)
        pulled = features(shot(situation_code="0651", shooter_is_away=True))
        self.assertEqual((pulled["extra_attacker"], pulled["power_play"]), (1.0, 0.0))
        self.assertEqual(features(shot(situation_code="0641", shooter_is_away=True))["power_play"], 1.0)

    def test_leaves_out_penalty_shots_and_empty_nets(self):
        self.assertFalse(is_modelled(shot(situation_code="0101")))
        self.assertFalse(is_modelled(shot(situation_code="1560", shooter_is_away=True)))
        self.assertFalse(is_modelled(shot(attacked_net_x=None)))
        self.assertTrue(is_modelled(shot()))

    def test_flags_rebounds_and_rushes(self):
        rebound = features(shot(previous_event_type="shot-on-goal", previous_x_coordinate=60,
                                previous_y_coordinate=-20, seconds_since_previous=2))
        self.assertEqual(rebound["rebound"], 1.0)
        self.assertGreater(rebound["rebound_angle_change"], 0)
        # A giveaway in the neutral zone two seconds earlier.
        rush = features(shot(previous_event_type="giveaway", previous_event_same_team=False,
                             previous_x_coordinate=10, previous_y_coordinate=0, seconds_since_previous=2))
        self.assertEqual(rush["rush"], 1.0)
        self.assertEqual(rush["rebound"], 0.0)

    def test_a_rebound_across_the_crease_counts_the_full_swing(self):
        f = features(shot(x_coordinate=75, y_coordinate=10, previous_event_type="shot-on-goal",
                          previous_x_coordinate=75, previous_y_coordinate=-10, seconds_since_previous=1))
        self.assertAlmostEqual(f["rebound_angle_change"], 2 * math.degrees(math.atan2(10, 14)))

    def test_a_periods_first_shot_has_no_previous_play_features(self):
        f = features(shot(previous_event_type=None, seconds_since_previous=None))
        self.assertEqual(f["rebound"] + f["rush"] + f["prev_faceoff"], 0)


if __name__ == "__main__":
    unittest.main()
