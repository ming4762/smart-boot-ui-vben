/**
 * 获取 Vditor 外观、内容或代码块对应的主题名称。
 * @param darkModeVal 深色模式值，仅 dark 使用深色主题，其余使用浅色主题
 * @param themeMode 主题类型——外观(默认), 内容, 代码块
 * @returns 对应的 Vditor 主题名称
 */
export const getTheme = (
  darkModeVal: null | string,
  themeMode: 'code' | 'content' | 'default' = 'default',
) => {
  const isDark = darkModeVal === 'dark';
  switch (themeMode) {
    case 'code': {
      return isDark ? 'dracula' : 'github';
    }
    case 'content': {
      return isDark ? 'dark' : 'light';
    }
    default: {
      return isDark ? 'dark' : 'classic';
    }
  }
};
