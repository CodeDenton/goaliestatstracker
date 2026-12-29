package com.creasevision.api.live;

/** The NHL's live data couldn't be read just now (down, slow, or an error page). */
public class NhlUnavailableException extends RuntimeException {
    public NhlUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
