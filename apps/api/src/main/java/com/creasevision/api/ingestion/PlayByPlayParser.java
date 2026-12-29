package com.creasevision.api.ingestion;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.creasevision.api.model.ShotZone;
import com.fasterxml.jackson.databind.JsonNode;

/**
 * Turns an NHL play-by-play into the shots on goal each goalie faced, with the play before each shot.
 * Shared by the nightly import and the live game view, so a live shot is read exactly like a stored one.
 */
public final class PlayByPlayParser {
    // Play-by-play bookkeeping, not action on the ice. A stoppage is always followed by a faceoff,
    // so skipping these never hides what led to a shot.
    private static final Set<String> NOT_GAME_ACTION = Set.of(
            "period-start", "period-end", "game-end", "stoppage", "delayed-penalty", "shootout-complete", "game-official");

    private PlayByPlayParser() {
    }

    public static List<NhlShotEventRow> shotEvents(JsonNode game) {
        List<NhlShotEventRow> events = new ArrayList<>();
        long gameId = game.path("id").asLong();
        String seasonId = game.path("season").asText();
        int homeTeamId = game.path("homeTeam").path("id").asInt();
        String homeTeam = game.path("homeTeam").path("abbrev").asText();
        String awayTeam = game.path("awayTeam").path("abbrev").asText();
        Map<Long, String> names = new HashMap<>();
        for (JsonNode spot : game.path("rosterSpots")) {
            names.put(spot.path("playerId").asLong(), (spot.path("firstName").path("default").asText("") + " "
                    + spot.path("lastName").path("default").asText("")).trim());
        }

        JsonNode previous = null;
        for (JsonNode play : game.path("plays")) {
            String type = play.path("typeDescKey").asText();
            if (NOT_GAME_ACTION.contains(type)) continue;
            JsonNode lastPlay = previous;
            previous = play;
            if (!type.equals("shot-on-goal") && !type.equals("goal")) continue;
            // Shootout attempts never count toward save percentage.
            JsonNode period = play.path("periodDescriptor");
            if ("SO".equals(period.path("periodType").asText())) continue;
            JsonNode details = play.path("details");
            long goalieId = details.path("goalieInNetId").asLong();
            int eventId = play.path("eventId").asInt();
            if (goalieId <= 0 || eventId <= 0 || !details.hasNonNull("xCoord") || !details.hasNonNull("yCoord")) continue;
            boolean shooterIsHome = details.path("eventOwnerTeamId").asInt() == homeTeamId;
            String defendingTeam = shooterIsHome ? awayTeam : homeTeam;
            long shooter = details.path(type.equals("goal") ? "scoringPlayerId" : "shootingPlayerId").asLong();
            events.add(new NhlShotEventRow(
                    gameId, seasonId, eventId, goalieId, defendingTeam,
                    details.path("xCoord").asInt(), details.path("yCoord").asInt(), type.equals("goal"),
                    ShotZone.attackedNetX(play.path("homeTeamDefendingSide").asText(null), shooterIsHome),
                    shooter > 0 ? shooter : null, names.get(shooter), textOrNull(details, "shotType"),
                    integerOrNull(period, "number"), textOrNull(play, "timeInPeriod"), textOrNull(play, "situationCode"),
                    previousPlay(play, lastPlay)));
        }
        return events;
    }

    private static NhlShotEventRow.PreviousPlay previousPlay(JsonNode shot, JsonNode previous) {
        if (previous == null) return null;
        Integer period = integerOrNull(shot.path("periodDescriptor"), "number");
        if (period == null || !period.equals(integerOrNull(previous.path("periodDescriptor"), "number"))) return null;
        Integer shotSeconds = clockSeconds(textOrNull(shot, "timeInPeriod"));
        Integer previousSeconds = clockSeconds(textOrNull(previous, "timeInPeriod"));
        if (shotSeconds == null || previousSeconds == null) return null;
        JsonNode details = previous.path("details");
        // The NHL credits each event to a team: the shooter's for shots (blocked ones too), the hitter's for hits,
        // the winner's for faceoffs.
        Boolean sameTeam = details.hasNonNull("eventOwnerTeamId")
                ? details.path("eventOwnerTeamId").asInt() == shot.path("details").path("eventOwnerTeamId").asInt()
                : null;
        return new NhlShotEventRow.PreviousPlay(previous.path("typeDescKey").asText(), sameTeam,
                integerOrNull(details, "xCoord"), integerOrNull(details, "yCoord"), Math.max(0, shotSeconds - previousSeconds));
    }

    /** "mm:ss" as seconds, or null when it isn't in that form. */
    public static Integer clockSeconds(String value) {
        if (value == null || !value.matches("\\d+:\\d{2}")) return null;
        String[] parts = value.split(":");
        return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
    }

    private static Integer integerOrNull(JsonNode node, String field) {
        return node.hasNonNull(field) ? node.path(field).asInt() : null;
    }

    private static String textOrNull(JsonNode node, String field) {
        return node.hasNonNull(field) ? node.path(field).asText() : null;
    }
}
