package com.creasevision.api.ingestion;
import java.util.List;
public record NhlPlayByPlay(List<NhlShotZoneRow> shotZones, List<NhlShotEventRow> shotEvents) { }
