export interface ContentDrop {
  id: string;
  title: string;
  selector: string;
  placement: "above" | "below";
  content: string;
  hide_target?: boolean;
  hide_content?: boolean;
  page_path?: string;
  style_overrides: {
    font_size?: string;
    font_weight?: string;
    color?: string;
    line_height?: string;
    padding_top?: string;
    padding_right?: string;
    padding_bottom?: string;
    padding_left?: string;
    margin_top?: string;
    margin_right?: string;
    margin_bottom?: string;
    margin_left?: string;
    max_width?: string;
    text_align?: string;
    background_color?: string;
    border_radius?: string;
    border?: string;
  };
  target_attribute: TargetAttribute | null;
  env_states: Record<string, EnvState>;
  created_at: string;
  updated_at: string;
}