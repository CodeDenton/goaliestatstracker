package com.creasevision.api.repository;

/** One stored save, with just what's needed to bucket it and say what it led to. */
public record SaveRow(String shotType, Integer xCoordinate, Integer yCoordinate, Integer attackedNetX, String situationCode,
        String afterSave) {
}
