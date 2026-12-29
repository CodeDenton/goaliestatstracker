package com.creasevision.api.night;

/** The night's games aren't all finished, so there's no Goalie of the Night yet. */
public class NightInProgressException extends RuntimeException {
    public NightInProgressException(String message) {
        super(message);
    }
}
