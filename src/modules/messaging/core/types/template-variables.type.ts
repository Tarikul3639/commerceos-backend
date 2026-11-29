/** JSON-like values supported by template renderers without coupling to a template engine. */
export type TemplateVariableValue =
  | string
  | number
  | boolean
  | null
  | Date
  | TemplateVariableValue[]
  | { [key: string]: TemplateVariableValue };

export type TemplateVariables = Record<string, TemplateVariableValue>;
