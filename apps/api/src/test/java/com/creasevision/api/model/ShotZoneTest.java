package com.creasevision.api.model;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ShotZoneTest {
    @Test
    void shooterAttacksTheNetTheOtherTeamDefends() {
        assertThat(ShotZone.attackedNetX("left", true)).isEqualTo(89);
        assertThat(ShotZone.attackedNetX("left", false)).isEqualTo(-89);
        assertThat(ShotZone.attackedNetX("right", true)).isEqualTo(-89);
        assertThat(ShotZone.attackedNetX("right", false)).isEqualTo(89);
        assertThat(ShotZone.attackedNetX(null, true)).isNull();
    }

    @Test
    void classifiesByDistanceToTheAttackedNet() {
        assertThat(ShotZone.classify(80, 4, 89)).isEqualTo("INNER_SLOT");
        assertThat(ShotZone.classify(60, 10, 89)).isEqualTo("SLOT");
        assertThat(ShotZone.classify(-80, 0, 89)).isEqualTo("PERIMETER");
    }

    @Test
    void fallsBackToTheNearerNetWhenTheAttackedNetIsUnknown() {
        assertThat(ShotZone.classify(-80, 0, null)).isEqualTo("INNER_SLOT");
        assertThat(ShotZone.classify(80, 0, null)).isEqualTo("INNER_SLOT");
    }
}
