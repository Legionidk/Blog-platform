export function errorHandler(err, req, res, next) {
    if (err.code === "P2002") {
        return res.status(409).json({
            error: "Resource already exists",
            details: err.meta?.target,
        });
    }

    if (err.code === "P2025") {
        return res.status(404).json({
            error: "Resource not found",
        });
    }

    if (err.code === "P2003") {
        return res.status(400).json({
            error: "Related resource does not exist",
        });
    }

    console.error(err);

    const response = {
        error: "Internal server error",
    };

    if (process.env.NODE_ENV !== "production") {
        response.details = err.message;
        response.stack = err.stack;
    }

    res.status(500).json(response);
}
