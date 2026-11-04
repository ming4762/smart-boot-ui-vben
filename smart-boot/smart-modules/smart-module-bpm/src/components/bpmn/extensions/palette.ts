import type ContextPadProvider from 'bpmn-js/lib/features/context-pad/ContextPadProvider';
import type ElementFactory from 'bpmn-js/lib/features/modeling/ElementFactory';
import type PaletteProvider from 'bpmn-js/lib/features/palette/PaletteProvider';
import type ReplaceMenuProvider from 'bpmn-js/lib/features/popup-menu/ReplaceMenuProvider';
import type { Element, Shape } from 'bpmn-js/lib/model/Types';

/** 在官方菜单生成后收窄入口；保留原生移动、删除、连接和快捷键能力。 */
class BpmPalette {
  static $inject = [
    'palette',
    'contextPad',
    'popupMenu',
    'elementFactory',
    'create',
    'autoPlace',
    'translate',
    'rules',
  ];

  constructor(
    palette: ConstructorParameters<typeof PaletteProvider>[0],
    contextPad: ConstructorParameters<typeof ContextPadProvider>[3],
    popupMenu: ConstructorParameters<typeof ReplaceMenuProvider>[1],
    factory: ElementFactory,
    create: ConstructorParameters<typeof PaletteProvider>[1],
    autoPlace: { append: (source: Element['parent'], shape: Shape) => void },
    translate: (text: string) => string,
    rules: ConstructorParameters<typeof ContextPadProvider>[10],
  ) {
    /** 用户任务和并行网关直接创建正确类型，不先创建通用 Task 再替换。 */
    const createAction = (type: string) => (event: Event) => {
      create.start(event, factory.createShape({ type }));
    };
    palette.registerProvider(500, {
      getPaletteEntries: () => (entries) => ({
        ...Object.fromEntries(
          Object.entries(entries).filter(([key]) =>
            [
              'create.end-event',
              'create.exclusive-gateway',
              'create.start-event',
              'global-connect-tool',
              'hand-tool',
              'lasso-tool',
              'space-tool',
              'tool-separator',
            ].includes(key),
          ),
        ),
        'create.user-task': {
          group: 'activity',
          className: 'bpmn-icon-user-task',
          title: translate('Create user task'),
          action: {
            click: createAction('bpmn:UserTask'),
            dragstart: createAction('bpmn:UserTask'),
          },
        },
        'create.parallel-gateway': {
          group: 'gateway',
          className: 'bpmn-icon-gateway-parallel',
          title: translate('Create parallel gateway'),
          action: {
            click: createAction('bpmn:ParallelGateway'),
            dragstart: createAction('bpmn:ParallelGateway'),
          },
        },
      }),
    });

    contextPad.registerProvider(500, {
      getContextPadEntries: (element) => (entries) => {
        const result = Object.fromEntries(
          Object.entries(entries).filter(([key]) =>
            ['connect', 'delete', 'replace'].includes(key),
          ),
        );
        for (const [type, icon, title] of [
          ['bpmn:EndEvent', 'bpmn-icon-end-event-none', 'Append end event'],
          ['bpmn:UserTask', 'bpmn-icon-user-task', 'Append user task'],
          ['bpmn:ExclusiveGateway', 'bpmn-icon-gateway-none', 'Append gateway'],
          [
            'bpmn:ParallelGateway',
            'bpmn-icon-gateway-parallel',
            'Append parallel gateway',
          ],
        ] as const) {
          const shape = factory.createShape({ type });
          // 自动追加不查原生 rules；显示前先检查，拖拽时仍由 rules 和命令保护。
          if (
            !rules.allowed('shape.create', {
              shape,
              target: element.parent,
              source: element,
            })
          ) {
            continue;
          }
          result[`append.${type}`] = {
            group: 'model',
            className: icon,
            title: translate(title),
            action: {
              click: () => autoPlace.append(element, shape),
              dragstart: (event) =>
                create.start(event, shape, { source: element }),
            },
          };
        }
        if (element.type === 'bpmn:EndEvent') {
          delete result.connect;
        }
        return result;
      },
    });

    const replaceProvider = {
      getPopupMenuEntries:
        (target: Element | Element[]) =>
        (entries: ReturnType<ReplaceMenuProvider['getPopupMenuEntries']>) => {
          if (Array.isArray(target)) {
            return {};
          }
          // 条件和默认出口只在 FE-06 属性面板配置，隐藏原生不受控的连线变体入口。
          const keys: string[] = [];
          if (target.type === 'bpmn:ParallelGateway') {
            keys.push('replace-with-exclusive-gateway');
          } else if (
            target.type === 'bpmn:ExclusiveGateway' &&
            !target.businessObject.default &&
            !target.outgoing?.some(
              (flow) => flow.businessObject.conditionExpression,
            )
          ) {
            keys.push('replace-with-parallel-gateway');
          }
          return Object.fromEntries(
            Object.entries(entries).filter(([key]) => keys.includes(key)),
          );
        },
      // 官方头部包含循环/多实例开关，必须一并移除，不能只过滤下方列表。
      getPopupMenuHeaderEntries: () => () => ({}),
    };
    popupMenu.registerProvider('bpmn-replace', 500, replaceProvider);
  }
}

/** 收窄官方菜单的本地适配，无额外插件注册层。 */
export const bpmPaletteModule = {
  __init__: ['bpmPalette'],
  bpmPalette: ['type', BpmPalette],
};
