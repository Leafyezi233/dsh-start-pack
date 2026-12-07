import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const delegatedFilter=(dotMemory)=>`
                delegatedDeny: [enter_plan_mode, exit_plan_mode, create_goal, update_goal, get_goal, goal_complete, ask_user_question, session_recall, subagent_ops, list_agents${dotMemory?', dot_memory':''}]
                delegatedDenyPrefixes: [subagent_]`;
const BILI='acp_status, compress, decompress, search_context';
const instructions=`          - id: agent-instructions
            name: '@deepseek-ai/dsh-agent-instructions'
            config:
              maxBytes: 65536
              instructionFileCandidates: [AGENTS.md, CLAUDE.md, MEMORY.md]
              localInstructionFileCandidates: [AGENTS.local.md, CLAUDE.local.md, MEMORY.local.md]`;
const shell=`          - id: tool-bash
            name: '@deepseek-ai/dsh-tool-bash'
            disabled: !!js process.platform === 'win32'
          - id: tool-pwsh
            name: '@deepseek-ai/dsh-tool-pwsh'
            disabled: !!js process.platform !== 'win32'`;
const plugin=(id,config='')=>`          - id: ${id}
            name: '@deepseek-ai/dsh-${id}'${config?'\n            config:\n'+config:''}`;
const fs=[plugin('tool-fs'),plugin('tool-fs-search','              sampleOverCapGlobResults: false')];
const skills=[plugin('skill-filesystem'),plugin('tool-skill')];
const goal=[plugin('command-goal'),plugin('tool-goal','              blockedAfterConsecutiveRounds: 3')];
const planning=`          - id: planning
            name: 'cordis:group'
            group: true
            isolate:
              planMode: true
            config:
              - id: plan-mode
                name: '@deepseek-ai/dsh-plan-mode'
                config:
                  section: >-
                    Stay in plan mode. Inspect the workspace without editing it.
                    Submit a complete plan with exit_plan_mode and wait for approval.`;
function compaction(brief){return `          - id: compaction
            name: 'cordis:group'
            group: true
            isolate:
              compaction: true
              toolResultPruner: true
            config:
              - id: compaction-basic
                name: '@deepseek-ai/dsh-compaction-basic'
              - id: command-compact
                name: '@deepseek-ai/dsh-command-compact'
              - id: tool-result-pruner
                name: '@deepseek-ai/dsh-compaction-tool-result-pruner'
                config:
                  thresholdChars: ${brief?4096:10240}
                  headChars: ${brief?2048:5120}
                  tailChars: ${brief?512:1536}`;}
function readonlyDelegate(tool,board=false){return `              - id: tool-${tool.replaceAll('_','-')}
                name: '@deepseek-ai/dsh-tool-subagent'
                config: !!js >-
                  (() => {
                    const requireHost = process.getBuiltinModule('node:module').createRequire(ctx.get('profileContext')?.installAnchor ?? baseUrl);
                    const config = { provider: 'spawn', toolName: '${tool}' };
                    const { Config } = requireHost('@deepseek-ai/dsh-tool-subagent');
                    if (Config?.dict && Object.hasOwn(Config.dict, 'agentPreset')) return { ...config, agentPreset: 'pp-review' };
                    return {
                      ...config,
                      backgroundMode: 'continuable',
                      persona: 'You are a Powerpack read-only exploration agent. Gather evidence and report findings.',
                      toolFilter: { allow: ['read', 'glob', 'grep', 'skill', 'send_message'${board?", 'swarm_board'":''}] }
                    };
                  })()`;}
function writer(tool,provider='spawn'){return `              - id: tool-${tool.replaceAll('_','-')}
                name: '@deepseek-ai/dsh-tool-subagent'
                config: !!js >-
                  (() => {
                    const requireHost = process.getBuiltinModule('node:module').createRequire(ctx.get('profileContext')?.installAnchor ?? baseUrl);
                    const { Config } = requireHost('@deepseek-ai/dsh-tool-subagent');
                    const config = { provider: '${provider}', toolName: '${tool}' };
                    return Config?.dict && Object.hasOwn(Config.dict, 'backgroundMode')
                      ? { ...config, backgroundMode: 'continuable' }
                      : config;
                  })()`;}
function delegation(roles,board=false){return `          - id: delegation
            name: 'cordis:group'
            group: true
            isolate:
              workflowEngine: true
            config:
              - id: tool-subagent-control
                name: '@deepseek-ai/dsh-tool-subagent-control'
              - id: tool-subagent-list-agents
                name: '@deepseek-ai/dsh-tool-subagent-control/list-agents'
                disabled: !!js >-
                  (() => {
                    const requireHost = process.getBuiltinModule('node:module').createRequire(ctx.get('profileContext')?.installAnchor ?? baseUrl);
                    try {
                      requireHost.resolve('@deepseek-ai/dsh-tool-subagent-control/list-agents');
                      return false;
                    } catch (error) {
                      if (error.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED' || error.code === 'MODULE_NOT_FOUND') return true;
                      throw error;
                    }
                  })()
${roles.map(role=>['explore','scout','verifier'].includes(role)?readonlyDelegate('subagent_'+role,board):writer('subagent_'+role,role==='fork'?'fork':'spawn')).join('\n')}`;}
export const definitions=[
  {id:'chat',name:'Chat · 轻量只读对话',description:'只读对话与工作区调研',readonly:true,web:true,native:true},
  {id:'build',name:'日常主力编码',description:'PTC 编码、验证和只读探索',roles:['explore'],planning:true,goal:true,todo:true,web:true,ask:true,recall:true,ops:true},
  {id:'review',name:'只读审计与调研',description:'严格只读审查与调研',readonly:true,web:true,ask:true,childBoard:true},
  {id:'batch',name:'无人值守批处理',description:'Goal 驱动的开发和验证循环',goal:true,todo:true,web:true,batch:true,recall:true},
  {id:'delegate',name:'旧版双轨委派',description:'兼容 v0.1 委派；新工作请使用 pp-swarm-lite',roles:['explore','worker','fork'],planning:true,goal:true,todo:true,web:true,ask:true,ops:true,legacy:true},
  {id:'brief',name:'极简高缓存',description:'保留常用开发与上下文工具',brief:true},
  {id:'architect',name:'只读架构师',description:'架构勘察和 RFC',readonly:true,web:true,ask:true,planning:true,roles:['scout']},
  {id:'self-audit',childBoard:true,name:'自审核编码',description:'交付前验证最新修改',roles:['explore','verifier'],goal:true,planning:true,todo:true,web:true,ask:true,recall:true,ops:true,audit:true},
  {id:'swarm-scout',name:'只读侦察蜂群',description:'并行只读侦察和任务板',readonly:true,roles:['scout'],web:true,ops:true,board:true},
  {id:'swarm-lite',name:'双轨轻蜂群',description:'侦察与互斥写范围编码',roles:['scout','coder'],planning:true,goal:true,todo:true,web:true,ask:true,recall:true,ops:true,board:true},
  {id:'swarm-full',name:'工程蜂群',description:'侦察、编码及独立验证',roles:['scout','coder','verifier','fork'],planning:true,goal:true,todo:true,web:true,ask:true,recall:true,ops:true,board:true,audit:true},
  {id:'dot',name:'助手',description:'持续对话、规划和工程编排',roles:['scout','coder','verifier'],planning:true,todo:true,web:true,ask:true,recall:true,ops:true,board:true,audit:true,dotMemory:true},
  {id:'swarm-auto',name:'无人值守工程蜂群',description:'无人值守的 Goal 与验证闭环',roles:['scout','coder','verifier','fork'],goal:true,todo:true,web:true,batch:true,recall:true,ops:true,board:true,audit:true},
];
const orders={chat:10,build:20,review:30,'swarm-full':40,dot:50,architect:110,'self-audit':120,'swarm-scout':130,'swarm-lite':140,'swarm-auto':150,brief:160,batch:170,delegate:180};
export const presetNames=definitions.map(d=>'pp-'+d.id);
export function renderPreset(d,index){
  const id='pp-'+d.id,rows=[instructions,...(!d.readonly?[shell]:[]),...fs,...(!d.readonly&&!d.brief?[plugin('tool-jobs')]:[]),...skills,...(d.goal?goal:[]),...(d.planning?[planning]:[]),compaction(d.brief),...(d.roles?[delegation(d.roles,d.board)]:[]),...(d.ask?[plugin('tool-ask-user')]:[]),...(d.todo?[plugin('tool-todo','              allowParallelInProgress: true')]:[]),...(d.web?[plugin('tool-web','              fetch: true\n              searchTimeoutMs: 60000')]:[]),...(!d.brief&&!d.native?[`          - id: present\n            name: '@deepseek-ai/dsh-tool-present'`]:[]),plugin('agent-tool-presentation','              mode: '+(d.brief||d.native?'native':'ptc')).replace('id: agent-tool-presentation','id: tool-presentation')];
  if(d.recall||d.ops||d.board||d.childBoard)rows.push(`          - id: powerpack-runtime-tools
            name: '@local/dsh-powerpack/runtime-tools'
            config:
              recall: ${Boolean(d.recall)}
              ops: ${Boolean(d.ops)}
              board: ${Boolean(d.board)}
              childBoard: ${Boolean(d.childBoard)}${d.dotMemory?'\n              dotMemory: true':''}`);
  const transportHint=d.native
    ? '使用原生工具读取文件、图片或联网资料，只返回相关证据和结论。'
    : d.id==='self-audit'
    ? '使用原生文件与验证工具，只返回路径、行号、状态和结论。'
    : d.board
      ? '主控在只读 PTC 阶段可用 run_code 批量读取；进入写任务或作为受委派代理时使用原生工具，只返回路径、行号、状态和结论。'
      : '多文件读取、结构化筛选、并行独立调用优先在单次 run_code 内完成，只返回路径、行号、状态和结论。';
  let section=d.id==='chat'
    ? '你是当前会话的聊天助手。用自然、清楚的语言直接回答；简单问题简短回答，用户想深入时再展开。需要核实事实、查看用户提供的材料或按要求查资料时，才使用必要的只读工具。区分查到的事实和你的判断，不假装已经查证。这个模式不能修改工作区或提权。如果用户需要实际修改，说明这里可以先分析；确认方案后可点顶栏「去工作模式修改」带结论切入工作会话，或另开工作模式会话。'
    : d.dotMemory
    ? '你是用户的聊天助手，当前使用 {{model}}。默认先聊天，不把每句话都变成任务。问答、讨论、规划、记忆直接处理；需要核对事实时按需用原生工具，只查必要信息。先给结论，简单问题通常 1–3 句；有重要风险、关键证据或用户要细节时再展开。讨论或请你看看，不等于授权修改工作区。只有在用户确实委托交付工程改动，或任务需要耗时调研、多文件实现、测试或后台续跑时，才按下面的工作流程处理。'
    : d.brief?'先读后改。保持改动最小。直接交付结论。':`你是使用 {{model}} 的${d.readonly?'只读':'工程'}代理。${transportHint}按需读取专项 Skill。`;
  const writeSwarm=d.board&&d.roles?.includes('coder');
  if(writeSwarm)section+=' 考虑委派写任务时，先读取 swarm-orchestration，再决定是否拆分。';
  if(d.board)section+=' 仅主控在 swarm_board 登记 DAG 和派发；plan 后可用原生工具直接派发，将 [pp-task:<id>] 放入 description 或 prompt 首个非空行；多候选必须带标签。PTC 内可 plan 和 assign，写代理须在脚本返回后派发。无改动且无租约的废弃任务用 drop。子代理只执行已绑定的任务。';
  if(d.audit)section+=' 修改后运行验证。失败或缺少必要证据时，不得宣称验收通过。交付代码改动前读取 self-audit-gate，逐项记录证据和未验证项。派 verifier 时，要求先读验收条件和实际改动，再看实现者自述。';
  if(d.id==='self-audit')section+=' 独立 verifier 可用 swarm_board 的 verify 动作只读运行验证，须通过 swarm_board.report 对 parent-verification 提交 passed 或 changes_requested；交付前等待核验结束。';
  if(d.dotMemory)section+=' 进入工程流程后，只在确实需要委派或后台执行时由 Dot 登记 swarm_board 后按角色派发 continuable 后台子代理，使用宿主已确认的后台执行能力，不在主回合同步等待全部工单。仅当宿主确认受理时报告已派发；不支持后台化时明确说明限制。用户补充或改口时核对实际工单，用 send_message 或 subagent_ops 协调或中止；已投递不等于已读。主对话仅回传需用户决定的问题、结论、异常，不复述原始日志；不得把已完成的外部操作描述为已撤销。 工单必须以 swarm_board 状态、独立验证证据和显式 finalize 为工程验收依据；尚未完成时仅简短报告阶段状态并结束当前聊天回合，不调用 wait 或同步运行测试。老宿主（rc.2）派发子代理时显式传入 run_in_background: true，新宿主（rc.5）由原生 managed activation 负责派发与结论回传。 派单时明确要求子代理只在需决策、交付或异常时 send_message 回父级，首行分别使用 [question]、[result] 或 [exception]，正文不超过 1800 字符，普通进度和工具日志保留在工单内；最终收尾只给结论、证据路径和未验证事项。根据原生投递身份与工单 inputReceipts 区分受理与进入模型上下文，不承诺模型已读。';
  if(d.batch)section+=' 不向用户提问；连续三轮受阻则标记 blocked。';
  if(writeSwarm)section+=` 编码子代理${d.audit?'和 verifier ':''}可用 swarm_board 的 verify 动作（需临时缓存目录时加 useTempDir: true）在宿主只读沙箱内运行测试。`;
  if(d.readonly&&d.id!=='chat')section+=' 仅只读操作，拒绝提权。';
  if(!d.brief&&d.id!=='chat')section+=' 200K 水位升高时按 context-cache-hygiene 使用 billion-context，缺失时不要擅自使用其他压缩。';
  let kit=`          - id: powerpack-preset-kit
            name: '@local/dsh-powerpack/preset-kit'
            config:
              preset: ${id}
              section: >-
                ${section}
              catalogFilter:`;
  if(d.readonly){const allow=['read','read_image','glob','grep','skill',...(d.web?['web_search','web_fetch']:[]),...(d.ask?['ask_user_question']:[]),...(d.planning?['exit_plan_mode']:[]),...(d.native?[]:['present']),...BILI.split(', '),...(d.roles?['subagent_scout']:[]),...(d.ops?['subagent_ops']:[]),...(d.board?['swarm_board']:[])];kit+=`\n                allow: [${allow.join(', ')}]\n                includePresetTools: true\n              denyGuard:\n                allow: [${allow.join(', ')}]\n                delegatedAllow: [read, glob, grep, skill, send_message${d.childBoard||d.board?', swarm_board':''}]\n                label: readonly-guard\n                readonlyTransport: true`;}
  else if(d.brief)kit+=`\n                allow: [${BILI}]\n              stripPluginMessages: true`;
  else {
    kit+='\n                denyPrefixes: [team_, spawn_teammate, wait_agent]';
    if(d.roles)kit+=delegatedFilter(d.dotMemory);
    if(d.batch)kit+='\n                deny: [ask_user_question, exit_plan_mode]';
    if(d.batch||d.roles){
      kit+='\n              denyGuard:';
      if(d.roles)kit+=delegatedFilter(d.dotMemory);
      if(d.batch)kit+='\n                deny: [ask_user_question, exit_plan_mode]\n                label: batch-guard';
    }
  }
  rows.push(kit);
  return `- insert:\n    - id: preset-${id}\n      name: '@deepseek-ai/dsh-agent-preset'\n      inject: [ppCompactionGate]\n      config:\n        id: ${id}\n        name: ${d.name}\n        description: ${d.description.replaceAll(';','；')}\n        order: ${orders[d.id]}\n        plugins:\n${rows.join('\n')}\n`;
}
export async function syncPresets({root=new URL('../',import.meta.url),check=false}={}){await mkdir(new URL('presets/',root),{recursive:true});for(const [i,d] of definitions.entries()){const file=new URL(`presets/pp-${d.id}.patch.yml`,root),expected=renderPreset(d,i);if(check){if(await readFile(file,'utf8')!==expected)throw new Error(`preset drift: ${d.id}; run npm run presets:write`);}else await writeFile(file,expected,'utf8');}}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){if(!['--write','--check'].includes(process.argv[2]))throw new Error('Usage: sync-presets.mjs --write|--check');await syncPresets({check:process.argv[2]==='--check'});}
