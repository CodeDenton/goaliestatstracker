package com.creasevision.api.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.creasevision.api.ingestion.NhlShotEventRow.AfterSave;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

class PlayByPlayAfterSaveTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int HOME = 10;
    private static final int AWAY = 20;

    @Test
    void aShotBySameTeamWithinThreeSecondsIsARebound() {
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "shot-on-goal", "05:02", AWAY)))
                .isEqualTo(new AfterSave(AfterSave.REBOUND, true, false));
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "missed-shot", "05:03", AWAY)))
                .isEqualTo(new AfterSave(AfterSave.REBOUND, false, false));
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "blocked-shot", "05:01", AWAY)))
                .isEqualTo(new AfterSave(AfterSave.REBOUND, false, false));
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "goal", "05:01", AWAY)))
                .isEqualTo(new AfterSave(AfterSave.REBOUND, true, true));
    }

    @Test
    void aFreezeIsTheGoalieStoppingPlay() {
        assertThat(afterFirstSave(save(1, "05:00", AWAY), stoppage(2, "05:00", "goalie-stopped-after-sog")).result())
                .isEqualTo(AfterSave.FROZEN);
        // Any other stoppage (icing, puck in the netting) is play going on as far as the goalie is concerned.
        assertThat(afterFirstSave(save(1, "05:00", AWAY), stoppage(2, "05:04", "puck-in-netting")).result())
                .isEqualTo(AfterSave.PLAY_ON);
    }

    @Test
    void everythingElseIsPlayOn() {
        // Too late, the other team, something else first, the period over.
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "shot-on-goal", "05:04", AWAY)).result()).isEqualTo(AfterSave.PLAY_ON);
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "shot-on-goal", "05:02", HOME)).result()).isEqualTo(AfterSave.PLAY_ON);
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "hit", "05:01", HOME), play(3, "shot-on-goal", "05:02", AWAY)).result())
                .isEqualTo(AfterSave.PLAY_ON);
        ObjectNode nextPeriod = play(2, "shot-on-goal", "00:01", AWAY);
        nextPeriod.with("periodDescriptor").put("number", 2);
        assertThat(afterFirstSave(save(1, "19:59", AWAY), nextPeriod).result()).isEqualTo(AfterSave.PLAY_ON);
        // Logged late, with a clock time before the save.
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "missed-shot", "04:40", AWAY)).result()).isEqualTo(AfterSave.PLAY_ON);
        // The last play of the game.
        assertThat(afterFirstSave(save(1, "19:59", AWAY)).result()).isEqualTo(AfterSave.PLAY_ON);
    }

    @Test
    void aDelayedPenaltyCallInBetweenIsSkipped() {
        assertThat(afterFirstSave(save(1, "05:00", AWAY), play(2, "delayed-penalty", "05:01", HOME), play(3, "shot-on-goal", "05:02", AWAY)).result())
                .isEqualTo(AfterSave.REBOUND);
    }

    @Test
    void aGoalHasNoAfterSave() {
        ObjectNode goal = save(1, "05:00", AWAY);
        goal.put("typeDescKey", "goal");
        goal.with("details").put("scoringPlayerId", 99);
        assertThat(PlayByPlayParser.shotEvents(game(goal, stoppage(2, "05:00", "goalie-stopped-after-sog"))).getFirst().afterSave()).isNull();
    }

    private static AfterSave afterFirstSave(ObjectNode... plays) {
        List<NhlShotEventRow> rows = PlayByPlayParser.shotEvents(game(plays));
        return rows.getFirst().afterSave();
    }

    private static ObjectNode game(ObjectNode... plays) {
        ObjectNode game = JSON.createObjectNode().put("id", 2026020001L).put("season", "20262027");
        game.putObject("homeTeam").put("id", HOME).put("abbrev", "VAN");
        game.putObject("awayTeam").put("id", AWAY).put("abbrev", "LAK");
        game.putArray("rosterSpots");
        ArrayNode list = game.putArray("plays");
        for (ObjectNode play : plays) list.add(play);
        return game;
    }

    private static ObjectNode play(int eventId, String type, String time, int team) {
        ObjectNode play = JSON.createObjectNode().put("eventId", eventId).put("typeDescKey", type).put("timeInPeriod", time)
                .put("homeTeamDefendingSide", "left").put("situationCode", "1551");
        play.putObject("periodDescriptor").put("number", 1).put("periodType", "REG");
        play.putObject("details").put("eventOwnerTeamId", team).put("xCoord", 70).put("yCoord", 5).put("goalieInNetId", 30)
                .put("shootingPlayerId", 99).put("shotType", "wrist");
        return play;
    }

    private static ObjectNode save(int eventId, String time, int team) {
        return play(eventId, "shot-on-goal", time, team);
    }

    private static ObjectNode stoppage(int eventId, String time, String reason) {
        ObjectNode play = play(eventId, "stoppage", time, HOME);
        ((ObjectNode) play.get("details")).removeAll().put("reason", reason);
        return play;
    }
}
