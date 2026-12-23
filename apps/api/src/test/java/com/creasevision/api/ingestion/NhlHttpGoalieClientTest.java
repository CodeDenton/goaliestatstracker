package com.creasevision.api.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.creasevision.api.model.Goalie;
import com.fasterxml.jackson.databind.ObjectMapper;

class NhlHttpGoalieClientTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final NhlHttpGoalieClient client = new NhlHttpGoalieClient(null, objectMapper);
    private static final String TWO_SHOT_PLAY_BY_PLAY = """
            {"id":2025020001,"season":"20252026","homeTeam":{"id":5,"abbrev":"PIT"},"awayTeam":{"abbrev":"EDM"},"plays":[
              {"eventId":31,"typeDescKey":"shot-on-goal","details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"xCoord":80,"yCoord":4}},
              {"eventId":32,"typeDescKey":"goal","details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"xCoord":76,"yCoord":8}}
            ]}""";

    @Test
    void mapsStableBiographyFromTheNhlRoster() throws Exception {
        Goalie goalie = client.toGoalie(
                objectMapper.readTree("""
                        { "player": {
                          "id": 8480280,
                          "firstName": { "default": "Jeremy" },
                          "lastName": { "default": "Swayman" },
                          "team": { "abbrev": "BOS", "commonName": { "default": "Bruins" }, "teamLogo": {} }
                        }}
                        """),
                objectMapper.readTree("""
                        {
                          "heightInCentimeters": 191,
                          "weightInKilograms": 89,
                          "shootsCatches": "L",
                          "birthDate": "1998-11-24",
                          "birthCity": { "default": "Anchorage" },
                          "birthStateProvince": { "default": "AK" },
                          "birthCountry": "USA",
                          "positionCode": "G"
                        }
                        """));

        assertThat(goalie.getHeightCm()).isEqualTo(191);
        assertThat(goalie.getWeightKg()).isEqualTo(89);
        assertThat(goalie.getCatches()).isEqualTo("L");
        assertThat(goalie.getBirthDate()).isEqualTo(LocalDate.of(1998, 11, 24));
        assertThat(goalie.getBirthCity()).isEqualTo("Anchorage");
        assertThat(goalie.getBirthStateProvince()).isEqualTo("AK");
        assertThat(goalie.getBirthCountry()).isEqualTo("USA");
        assertThat(goalie.getPositionCode()).isEqualTo("G");
        assertThat(goalie.getProfileUpdatedAt()).isNotNull();
    }

    @Test
    void asksForGoalieTeamSplitsInTheOnlyShapeNhlStatsAccepts() {
        assertThat(NhlHttpGoalieClient.goalieSummaryUrl("20262027", 6, 50)).isEqualTo(
                "https://api.nhle.com/stats/rest/en/goalie/summary?isAggregate=false&isGame=false"
                + "&sort=%5B%7B%22property%22:%22wins%22,%22direction%22:%22DESC%22%7D,"
                + "%7B%22property%22:%22savePct%22,%22direction%22:%22DESC%22%7D,"
                + "%7B%22property%22:%22playerId%22,%22direction%22:%22ASC%22%7D%5D"
                + "&start=50&limit=50&cayenneExp=franchiseId%3D6%20and%20gameTypeId%3D2"
                + "%20and%20seasonId%3C%3D20262027%20and%20seasonId%3E%3D20262027");
    }

    @Test
    void mapsRegularSeasonTeamSplitRowsAndExcludesPlayoffAndAggregateRows() throws Exception {
        List<NhlGoalieSeasonRow> rows = client.toRegularSeasonTeamSplits(objectMapper.readTree("""
                { "data": [
                  { "gameTypeId": 2, "playerId": 8479973, "playerName": "Stuart Skinner", "teamAbbrevs": "EDM",
                    "gamesPlayed": 42, "wins": 22, "losses": 16, "otLosses": 3, "saves": 1057,
                    "shotsAgainst": 1149, "goalsAgainstAverage": 2.76, "savePct": 0.920 },
                  { "gameTypeId": 2, "playerId": 8479973, "playerName": "Stuart Skinner", "teamAbbrevs": "PIT",
                    "gamesPlayed": 18, "wins": 8, "losses": 8, "otLosses": 1, "saves": 441,
                    "shotsAgainst": 493, "goalsAgainstAverage": 2.91, "savePct": 0.894 },
                  { "gameTypeId": 3, "playerId": 8479973, "playerName": "Stuart Skinner", "teamAbbrevs": "PIT" },
                  { "gameTypeId": 2, "playerId": 8479973, "playerName": "Stuart Skinner", "teamAbbrevs": "EDM, PIT" }
                ] }
                """));

        assertThat(rows).extracting(NhlGoalieSeasonRow::teamAbbreviation).containsExactly("EDM", "PIT");
        assertThat(rows.getFirst()).extracting(NhlGoalieSeasonRow::gamesPlayed, NhlGoalieSeasonRow::saves,
                NhlGoalieSeasonRow::shotsAgainst, NhlGoalieSeasonRow::goalsAgainstAvg, NhlGoalieSeasonRow::savePctg)
                .containsExactly(42, 1057, 1149, 2.76, .920);
    }

    @Test
    void keepsTeamSplitRowsShapedLikeTheRealNhlResponse() throws Exception {
        // Trimmed from a live goalie/summary response: it has no gameTypeId field.
        List<NhlGoalieSeasonRow> rows = client.toRegularSeasonTeamSplits(objectMapper.readTree("""
                { "data": [
                  { "gamesPlayed": 21, "goalieFullName": "Leevi Merilainen", "losses": 12, "otLosses": 2,
                    "playerId": 8482447, "savePct": 0.88436, "saves": 543, "seasonId": 20262027,
                    "shotsAgainst": 614, "goalsAgainstAverage": 3.61287, "teamAbbrevs": "VAN", "wins": 7 }
                ] }
                """));

        assertThat(rows).singleElement().extracting(NhlGoalieSeasonRow::goalieId, NhlGoalieSeasonRow::goalieLastName,
                NhlGoalieSeasonRow::teamAbbreviation, NhlGoalieSeasonRow::saves)
                .containsExactly(8482447L, "Merilainen", "VAN", 543);
    }

    @Test
    void mapsGoaliesFromOneCompletedGameBoxscore() throws Exception {
        List<NhlGoalieGameRow> rows = client.toGoalieGameRows(objectMapper.readTree("""
                { "id": 2025020001, "season": "20252026", "gameDate": "2025-10-07", "gameType": 2, "gameState": "OFF",
                  "gameOutcome": { "lastPeriodType": "OT" },
                  "homeTeam": { "abbrev": "PIT", "score": 3 }, "awayTeam": { "abbrev": "EDM", "score": 2 },
                  "playerByGameStats": {
                    "homeTeam": { "goalies": [{ "playerId": 8477465, "starter": true, "decision": "W", "toi": "60:00", "saveShotsAgainst": "25/27", "goalsAgainst": 2 }] },
                    "awayTeam": { "goalies": [{ "playerId": 8479973, "starter": true, "decision": "L", "toi": "58:44", "saveShotsAgainst": "28/31", "goalsAgainst": 3 }] }
                  } }
                """));
        assertThat(rows).hasSize(2);
        assertThat(rows.getFirst()).extracting(NhlGoalieGameRow::gameId, NhlGoalieGameRow::team, NhlGoalieGameRow::saves, NhlGoalieGameRow::shotsAgainst, NhlGoalieGameRow::timeOnIceSeconds)
                .containsExactly(2025020001L, "PIT", 25, 27, 3600);
        assertThat(rows.getFirst().lastPeriodType()).isEqualTo("OT");
    }

    @Test
    void parsesShotEventsFromOnePlayByPlayDownload() throws Exception {
        HttpClient http = mock(HttpClient.class);
        @SuppressWarnings("unchecked") HttpResponse<String> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(200);
        when(response.headers()).thenReturn(HttpHeaders.of(Map.of("content-type", List.of("application/json")), (name, value) -> true));
        when(response.body()).thenReturn(TWO_SHOT_PLAY_BY_PLAY);
        doReturn(response).when(http).send(any(), any());

        List<NhlShotEventRow> shots = new NhlHttpGoalieClient(http, objectMapper).fetchShotEvents(2025020001L);

        verify(http).send(any(), any());
        assertThat(shots).extracting(NhlShotEventRow::eventId).containsExactly(31, 32);
    }

    @Test
    void recordsTheNetEachShooterWasAttacking() throws Exception {
        // Home (PIT) defends the left net, so EDM attacks the left net at x=-89 and PIT attacks the right net at x=89.
        // A play with no defending side is stored with an unknown (null) attacked net.
        List<NhlShotEventRow> rows = client.toShotEvents(objectMapper.readTree("""
                {"id":2025020001,"season":"20252026","homeTeam":{"id":5,"abbrev":"PIT"},"awayTeam":{"abbrev":"EDM"},"plays":[
                  {"eventId":41,"typeDescKey":"shot-on-goal","homeTeamDefendingSide":"left","details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"xCoord":-80,"yCoord":0}},
                  {"eventId":42,"typeDescKey":"shot-on-goal","homeTeamDefendingSide":"left","details":{"goalieInNetId":8479973,"eventOwnerTeamId":5,"xCoord":-80,"yCoord":0}},
                  {"eventId":43,"typeDescKey":"shot-on-goal","details":{"goalieInNetId":8479973,"eventOwnerTeamId":5,"xCoord":70,"yCoord":0}}
                ]}"""));

        assertThat(rows).extracting(NhlShotEventRow::eventId, NhlShotEventRow::attackedNetX)
                .containsExactly(org.assertj.core.groups.Tuple.tuple(41, -89), org.assertj.core.groups.Tuple.tuple(42, 89), org.assertj.core.groups.Tuple.tuple(43, null));
    }

    @Test
    void recordsWhoShotAndWhenAndSkipsShootoutAttempts() throws Exception {
        List<NhlShotEventRow> rows = client.toShotEvents(objectMapper.readTree("""
                {"id":2025020001,"season":"20252026","homeTeam":{"id":5,"abbrev":"PIT"},"awayTeam":{"abbrev":"EDM"},
                 "rosterSpots":[{"playerId":8478402,"firstName":{"default":"Connor"},"lastName":{"default":"McDavid"}}],
                 "plays":[
                  {"eventId":51,"typeDescKey":"goal","timeInPeriod":"02:47","periodDescriptor":{"number":4,"periodType":"OT"},
                   "details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"scoringPlayerId":8478402,"shotType":"snap","xCoord":80,"yCoord":4}},
                  {"eventId":52,"typeDescKey":"shot-on-goal","timeInPeriod":"00:00","periodDescriptor":{"number":5,"periodType":"SO"},
                   "details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"shootingPlayerId":8478402,"xCoord":75,"yCoord":0}}
                ]}"""));

        assertThat(rows).singleElement().extracting(NhlShotEventRow::shooterName,
                NhlShotEventRow::shotType, NhlShotEventRow::period, NhlShotEventRow::timeInPeriod)
                .containsExactly("Connor McDavid", "snap", 4, "02:47");
    }

    @Test
    void recordsTheSituationAndThePlayBeforeEachShot() throws Exception {
        // EDM (team 22) shoots, PIT blocks; the stoppage between plays is skipped.
        List<NhlShotEventRow> rows = client.toShotEvents(objectMapper.readTree("""
                {"id":2025020001,"season":"20252026","homeTeam":{"id":5,"abbrev":"PIT"},"awayTeam":{"abbrev":"EDM"},"plays":[
                  {"eventId":60,"typeDescKey":"period-start","timeInPeriod":"00:00","periodDescriptor":{"number":2}},
                  {"eventId":61,"typeDescKey":"shot-on-goal","timeInPeriod":"00:20","situationCode":"1551","periodDescriptor":{"number":2},
                   "details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"shootingPlayerId":8478402,"xCoord":70,"yCoord":-3}},
                  {"eventId":62,"typeDescKey":"goal","timeInPeriod":"00:22","situationCode":"1541","periodDescriptor":{"number":2},
                   "details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"scoringPlayerId":8477934,"xCoord":84,"yCoord":2}},
                  {"eventId":63,"typeDescKey":"faceoff","timeInPeriod":"00:22","periodDescriptor":{"number":2},
                   "details":{"eventOwnerTeamId":5,"xCoord":0,"yCoord":0}},
                  {"eventId":64,"typeDescKey":"giveaway","timeInPeriod":"00:30","periodDescriptor":{"number":2},
                   "details":{"eventOwnerTeamId":5,"xCoord":-40,"yCoord":10}},
                  {"eventId":65,"typeDescKey":"stoppage","timeInPeriod":"00:31","periodDescriptor":{"number":2}},
                  {"eventId":66,"typeDescKey":"shot-on-goal","timeInPeriod":"00:34","situationCode":"1551","periodDescriptor":{"number":2},
                   "details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"shootingPlayerId":8478402,"xCoord":60,"yCoord":5}}
                ]}"""));

        // Goals use the scorer as the shooter.
        assertThat(rows).extracting(NhlShotEventRow::shooterId, NhlShotEventRow::situationCode).containsExactly(
                org.assertj.core.groups.Tuple.tuple(8478402L, "1551"),
                org.assertj.core.groups.Tuple.tuple(8477934L, "1541"),
                org.assertj.core.groups.Tuple.tuple(8478402L, "1551"));
        assertThat(rows).extracting(NhlShotEventRow::previousPlay).containsExactly(
                // A period's first shot has nothing before it.
                null,
                // Two seconds after a teammate's shot: a rebound.
                new NhlShotEventRow.PreviousPlay("shot-on-goal", true, 70, -3, 2),
                // After PIT's giveaway, skipping the stoppage.
                new NhlShotEventRow.PreviousPlay("giveaway", false, -40, 10, 4));
    }

    @Test
    void neverLinksAShotToAPlayFromTheLastPeriod() throws Exception {
        List<NhlShotEventRow> rows = client.toShotEvents(objectMapper.readTree("""
                {"id":2025020001,"season":"20252026","homeTeam":{"id":5,"abbrev":"PIT"},"awayTeam":{"abbrev":"EDM"},"plays":[
                  {"eventId":70,"typeDescKey":"hit","timeInPeriod":"19:59","periodDescriptor":{"number":1},
                   "details":{"eventOwnerTeamId":22,"xCoord":50,"yCoord":30}},
                  {"eventId":71,"typeDescKey":"shot-on-goal","timeInPeriod":"00:05","situationCode":"1551","periodDescriptor":{"number":2},
                   "details":{"goalieInNetId":8477465,"eventOwnerTeamId":22,"shootingPlayerId":8478402,"xCoord":70,"yCoord":0}}
                ]}"""));

        assertThat(rows).singleElement().extracting(NhlShotEventRow::previousPlay).isNull();
    }

    @Test
    void preservesIndividualShotCoordinatesForRinkMaps() throws Exception {
        List<NhlShotEventRow> rows = client.toShotEvents(objectMapper.readTree(TWO_SHOT_PLAY_BY_PLAY));

        assertThat(rows).extracting(NhlShotEventRow::eventId, NhlShotEventRow::defendingTeam,
                NhlShotEventRow::xCoordinate, NhlShotEventRow::yCoordinate, NhlShotEventRow::goal)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(31, "PIT", 80, 4, false),
                        org.assertj.core.groups.Tuple.tuple(32, "PIT", 76, 8, true));
    }
}
