package com.creasevision.api.xg;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import java.io.InputStream;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

class XgModelTest {
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void scoresEveryTestShotTheSameAsPython() throws Exception {
        JsonNode model = modelJson();
        XgModel xg = new XgModel(model);
        assertThat(model.path("testCases").size()).isGreaterThan(30);

        for (JsonNode testCase : model.path("testCases")) {
            XgShot shot = shot(testCase.path("shot"));
            double[] features = XgFeatures.of(shot);
            if (testCase.path("xg").isNull()) {
                assertThat(features).as("left out of the model: %s", shot).isNull();
                assertThat(xg.expectedGoals(shot)).isNull();
                continue;
            }
            for (int i = 0; i < features.length; i++) {
                assertThat(features[i]).as("%s for %s", XgFeatures.NAMES.get(i), shot)
                        .isCloseTo(testCase.path("features").get(i).asDouble(), within(1e-9));
            }
            assertThat(xg.expectedGoals(shot)).as("xG for %s", shot)
                    .isCloseTo(testCase.path("xg").asDouble(), within(1e-6));
        }
    }

    @Test
    void refusesAModelTrainedOnDifferentFeatures() throws Exception {
        ObjectNode model = (ObjectNode) modelJson();
        model.putArray("features").add("distance");

        assertThatThrownBy(() -> new XgModel(model)).hasMessageContaining("trained on features");
    }

    @Test
    void ratesASlotShotAboveAPointShot() throws Exception {
        XgModel xg = new XgModel(modelJson());
        XgShot slot = new XgShot(79, 0, 89, "wrist", 2, "1551", false, "faceoff", true, 69, 22, 20);
        XgShot point = new XgShot(30, -15, 89, "slap", 2, "1551", false, "faceoff", true, 69, 22, 20);

        assertThat(xg.expectedGoals(slot)).isBetween(0.15, 0.30);
        assertThat(xg.expectedGoals(point)).isLessThan(0.08);
    }

    private JsonNode modelJson() throws Exception {
        try (InputStream in = XgModel.class.getResourceAsStream("/xg-model.json")) {
            return objectMapper.readTree(in);
        }
    }

    private static XgShot shot(JsonNode raw) {
        return new XgShot(raw.path("x_coordinate").asInt(), raw.path("y_coordinate").asInt(),
                integer(raw, "attacked_net_x"), text(raw, "shot_type"), integer(raw, "period"),
                text(raw, "situation_code"), raw.path("shooter_is_away").asBoolean(),
                text(raw, "previous_event_type"),
                raw.path("previous_event_same_team").isNull() ? null : raw.path("previous_event_same_team").asBoolean(),
                integer(raw, "previous_x_coordinate"), integer(raw, "previous_y_coordinate"),
                integer(raw, "seconds_since_previous"));
    }

    private static Integer integer(JsonNode raw, String field) {
        return raw.path(field).isNull() ? null : raw.path(field).asInt();
    }

    private static String text(JsonNode raw, String field) {
        return raw.path(field).isNull() ? null : raw.path(field).asText();
    }
}
