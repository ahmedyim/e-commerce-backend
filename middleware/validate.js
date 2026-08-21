import { z } from "zod";

const validate = (schema) => async (req, res, next) => {
  try {
    const parsed = await schema.parseAsync({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    // req.body and req.params can be safely reassigned
    req.body = parsed.body ?? req.body;
    req.params = parsed.params ?? req.params;

    // req.query is a read-only getter; mutate it in place instead of reassigning
    if (parsed.query && req.query) {
      Object.keys(req.query).forEach((key) => delete req.query[key]);
      Object.assign(req.query, parsed.query);
    }

    return next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        status: "fail",
        message: "Validation error",
        errors: error.errors.map((err) => ({
          field: err.path.slice(1).join("."),
          message: err.message,
        })),
      });
    }
    return next(error);
  }
};

export default validate;