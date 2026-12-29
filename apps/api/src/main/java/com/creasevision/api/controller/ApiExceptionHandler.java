package com.creasevision.api.controller;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import com.creasevision.api.service.NotFoundException;
@RestControllerAdvice public class ApiExceptionHandler {
    @ExceptionHandler({IllegalArgumentException.class,org.springframework.web.bind.MissingServletRequestParameterException.class,org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class}) @ResponseStatus(HttpStatus.BAD_REQUEST) ApiError invalid(Exception e){return new ApiError(Instant.now(),400,"bad_request",e.getMessage());}
    @ExceptionHandler(NotFoundException.class) @ResponseStatus(HttpStatus.NOT_FOUND) ApiError missing(NotFoundException e){return new ApiError(Instant.now(),404,"not_found",e.getMessage());}
    @ExceptionHandler(com.creasevision.api.live.NhlUnavailableException.class) @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE) ApiError nhlUnavailable(com.creasevision.api.live.NhlUnavailableException e){return new ApiError(Instant.now(),503,"nhl_unavailable",e.getMessage());}
    @ExceptionHandler(com.creasevision.api.night.NightInProgressException.class) @ResponseStatus(HttpStatus.CONFLICT) ApiError nightInProgress(com.creasevision.api.night.NightInProgressException e){return new ApiError(Instant.now(),409,"night_in_progress",e.getMessage());}
    public record ApiError(Instant timestamp,int status,String code,String message){}
}
