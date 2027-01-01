"""Builds docs/infrastructure/index.html from template.html, drawing the diagrams as inline SVG.

Run from the repository root after changing a diagram or the text:

    python3 docs/infrastructure/build.py

Node positions and arrows are defined below; the prose lives in template.html.
"""
import html
import math
from pathlib import Path

HERE = Path(__file__).parent

# AWS architecture-icon category colours.
C = {
    'net': '#8C4FFF', 'store': '#7AA116', 'db': '#C925D1', 'compute': '#ED7100',
    'sec': '#DD344C', 'integ': '#E7157B', 'mgmt': '#E7157B', 'person': '#4B5563', 'gh': '#24292F', 'aws': '#232F3E',
}

G = 'fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"'
GLYPHS = {
    'cloudfront': ('net', f'<g {G}><circle cx="32" cy="32" r="15"/><ellipse cx="32" cy="32" rx="6.5" ry="15"/><path d="M17 32h30"/></g>'),
    's3': ('store', f'<g {G}><ellipse cx="32" cy="21" rx="14" ry="4.5"/><path d="M18 21l3.5 23c.5 3 21.5 3 22 0L46 21"/></g>'),
    'cognito': ('sec', f'<g {G}><circle cx="32" cy="24" r="7"/><path d="M18 47c2-10 26-10 28 0"/></g>'),
    'apigw': ('integ', f'<g {G}><path d="M25 18l-9 14 9 14M39 18l9 14-9 14M29 44l6-24"/></g>'),
    'lambda': ('compute', f'<g {G}><path d="M18 17h8l16 29h5M31 27L20 46"/></g>'),
    'dynamodb': ('db', f'<g {G}><ellipse cx="32" cy="19" rx="14" ry="5"/><path d="M18 19v26c0 6.5 28 6.5 28 0V19M18 32c0 6.5 28 6.5 28 0"/></g>'),
    'sqs': ('integ', f'<g {G}><rect x="16" y="21" width="32" height="23" rx="2"/><path d="M16 23l16 12 16-12"/></g>'),
    'scheduler': ('integ', f'<g {G}><circle cx="32" cy="32" r="15"/><path d="M32 23v10l7 5"/></g>'),
    'ssm': ('mgmt', f'<g {G}><circle cx="23" cy="32" r="7"/><path d="M30 32h18M42 32v7M47 32v5"/></g>'),
    'kms': ('sec', f'<g {G}><rect x="20" y="30" width="24" height="18" rx="3"/><path d="M25 30v-6a7 7 0 0 1 14 0v6M32 37v4"/></g>'),
    'cloudwatch': ('mgmt', f'<g {G}><path d="M16 44h32M17 38l9-10 8 6 13-15"/></g>'),
    'xray': ('mgmt', f'<g {G}><circle cx="32" cy="32" r="12"/><path d="M32 14v8M32 42v8M14 32h8M42 32h8"/></g>'),
    'sns': ('integ', f'<g {G}><path d="M17 27h7l17-10v30l-17-10h-7zM24 37l3 10"/></g>'),
    'iam': ('sec', f'<g {G}><rect x="20" y="14" width="24" height="36" rx="4"/><circle cx="32" cy="28" r="5"/><path d="M25 42h14"/></g>'),
    'user': ('person', f'<g {G}><rect x="22" y="13" width="20" height="38" rx="4"/><path d="M29 45h6"/></g>'),
    'sms': ('person', f'<g {G}><path d="M16 20h32v20H30l-8 7v-7h-6z"/><path d="M23 30h18"/></g>'),
    'email': ('person', f'<g {G}><rect x="16" y="21" width="32" height="23" rx="2"/><path d="M16 23l16 12 16-12"/></g>'),
    'github': ('gh', f'<g {G}><circle cx="23" cy="18" r="4"/><circle cx="23" cy="46" r="4"/><circle cx="42" cy="24" r="4"/><path d="M23 22v20M42 28c0 9-19 6-19 14"/></g>'),
    'check': ('gh', f'<g {G}><circle cx="32" cy="32" r="15"/><path d="M25 32l5 5 10-11"/></g>'),
    'cloud': ('aws', f'<g {G}><path d="M22 44h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z"/></g>'),
    'actions': ('gh', f'<g {G}><circle cx="32" cy="32" r="15"/><path d="M28 25l10 7-10 7z"/></g>'),
}

SYMBOLS = ''.join(
    f'<symbol id="i-{k}" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="{C[cat]}"/>{g}</symbol>'
    for k, (cat, g) in GLYPHS.items()
)

T = 64          # tile size
HX, HT, HB = 12, 12, 44  # gap kept clear right/left, top, bottom (labels sit below)


def esc(s):
    return html.escape(s, quote=True)


def clip(node, dx, dy):
    """Distance from a node's centre to its edge (plus label clearance) along (dx, dy)."""
    n = math.hypot(dx, dy)
    ux, uy = dx / n, dy / n
    cands = []
    if abs(ux) > 1e-9:
        cands.append((T / 2 + HX) / abs(ux))
    if uy > 1e-9:
        cands.append((T / 2 + HB + (12 if node.get('sub') else 0)) / uy)
    if uy < -1e-9:
        cands.append((T / 2 + HT) / -uy)
    return min(cands), ux, uy


def diagram(W, H, nodes, edges, label, groups=()):
    out = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{esc(label)}" class="dg" style="max-width:{W * 1.15:.0f}px">']
    for g in groups:
        x, y, w, h, title = g
        out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" class="grp"/>'
                   f'<text x="{x + 14}" y="{y + 22}" class="gt">{esc(title)}</text>')
    for e in edges:
        a, b, text = e[0], e[1], e[2]
        opts = e[3] if len(e) > 3 else {}
        A, B = nodes[a], nodes[b]
        pts = [(A['x'] + T / 2, A['y'] + T / 2)] + opts.get('via', []) + [(B['x'] + T / 2, B['y'] + T / 2)]
        pts = [list(p) for p in pts]
        if 'from' in opts:
            pts[0] = list(opts['from'])
        else:
            d, ux, uy = clip(A, pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])
            pts[0] = [pts[0][0] + ux * d, pts[0][1] + uy * d]
        if 'to' in opts:
            pts[-1] = list(opts['to'])
        else:
            d, ux, uy = clip(B, pts[-2][0] - pts[-1][0], pts[-2][1] - pts[-1][1])
            pts[-1] = [pts[-1][0] + ux * d, pts[-1][1] + uy * d]
        cls = 'ln' + (' dash' if opts.get('dash') else '') + (' hot' if opts.get('hot') else '')
        marker = 'url(#ahot)' if opts.get('hot') else 'url(#a)'
        start = f' marker-start="{marker}"' if opts.get('both') else ''
        p = ' '.join(f'{x:.0f},{y:.0f}' for x, y in pts)
        out.append(f'<polyline points="{p}" class="{cls}" marker-end="{marker}"{start}/>')
        if text:
            seg = opts.get('seg')
            if seg is None:
                seg = max(range(len(pts) - 1), key=lambda i: math.dist(pts[i], pts[i + 1]))
            (x1, y1), (x2, y2) = pts[seg], pts[seg + 1]
            lx, ly = (x1 + x2) / 2 + opts.get('dx', 0), (y1 + y2) / 2 + opts.get('dy', -8)
            anchor = opts.get('anchor', 'middle')
            for i, line in enumerate(text.split('|')):
                out.append(f'<text x="{lx:.0f}" y="{ly + i * 15:.0f}" text-anchor="{anchor}" class="el">{esc(line)}</text>')
    for k, n in nodes.items():
        cx = n['x'] + T / 2
        out.append(f'<use href="#i-{n["icon"]}" x="{n["x"]}" y="{n["y"]}" width="{T}" height="{T}"/>')
        out.append(f'<text x="{cx:.0f}" y="{n["y"] + T + 20}" text-anchor="middle" class="nl">{esc(n["label"])}</text>')
        if n.get('sub'):
            out.append(f'<text x="{cx:.0f}" y="{n["y"] + T + 36}" text-anchor="middle" class="ns">{esc(n["sub"])}</text>')
    out.append('</svg>')
    return ''.join(out)


def N(x, y, icon, label, sub=''):
    return {'x': x, 'y': y, 'icon': icon, 'label': label, 'sub': sub}


# --------------------------------------------------------------------------- overview
ov_nodes = {
    'user': N(30, 300, 'user', 'Phone or laptop', 'the PWA and admin'),
    'cf': N(250, 70, 'cloudfront', 'CloudFront', 'app + admin sites'),
    's3w': N(470, 70, 's3', 'S3', 'web files'),
    'cog': N(250, 300, 'cognito', 'Cognito', '2 user pools'),
    'api': N(250, 530, 'apigw', 'API Gateway', 'HTTP + WebSocket'),
    'fn': N(470, 530, 'lambda', 'Lambda', '8 functions'),
    'ddb': N(730, 270, 'dynamodb', 'DynamoDB', 'one table'),
    's3u': N(730, 400, 's3', 'S3', 'uploads'),
    'ssm': N(730, 530, 'ssm', 'Parameter Store', 'provider keys'),
    'sqs': N(390, 740, 'sqs', 'SQS', 'work queues'),
    'sch': N(560, 740, 'scheduler', 'Scheduler', 'payment release'),
    'cw': N(960, 430, 'cloudwatch', 'CloudWatch', 'logs, alarms'),
    'sns': N(960, 650, 'sns', 'SNS', 'alert email'),
}
ov_edges = [
    ('user', 'cf', '1  load the app', {'via': [(62, 102)], 'seg': 1}),
    ('cf', 's3w', 'read files'),
    ('user', 'cog', '2  sign in → token'),
    ('user', 'api', '3  call with token', {'via': [(62, 562)], 'seg': 1}),
    ('api', 'cog', 'check token', {'dash': True, 'anchor': 'start', 'dx': 8, 'dy': 4}),
    ('api', 'fn', 'route'),
    ('fn', 'ddb', '', {'via': [(640, 562), (640, 302)], 'from': (546, 562)}),
    ('fn', 's3u', '', {'via': [(640, 562), (640, 432)], 'from': (546, 562)}),
    ('fn', 'ssm', 'data, files, keys', {'dx': -40}),
    ('fn', 'sqs', 'queue work', {'both': True, 'dash': True, 'anchor': 'end', 'dx': -6, 'dy': 4}),
    ('sch', 'fn', 'release due', {'dash': True, 'anchor': 'start', 'dx': 6, 'dy': 4}),
    ('cw', 'sns', 'alarm fires'),
]
overview = diagram(
    1060, 860, ov_nodes, ov_edges,
    'Overview: the browser loads the app from CloudFront and S3, signs in with Cognito, and calls API Gateway, '
    'which routes to Lambda functions that use DynamoDB, S3 uploads, Parameter Store, SQS and EventBridge Scheduler. '
    'CloudWatch watches everything and sends alarms through SNS.',
    groups=[(690, 228, 168, 418, 'Data and keys'), (912, 392, 142, 380, 'Watches it all')],
)

# --------------------------------------------------------------------------- flows
f_web = diagram(
    760, 210,
    {'user': N(30, 50, 'user', 'Browser'), 'cf': N(330, 50, 'cloudfront', 'CloudFront', 'cache at the edge'),
     's3': N(630, 50, 's3', 'S3 bucket', 'private')},
    [('user', 'cf', 'GET /jobs/123'), ('cf', 's3', 'signed read (OAC)')],
    'A browser request goes to CloudFront, which reads the file from a private S3 bucket.')

f_auth = diagram(
    900, 400,
    {'user': N(30, 160, 'user', 'Browser'), 'cog': N(330, 20, 'cognito', 'Cognito', 'users or admins pool'),
     'api': N(330, 270, 'apigw', 'API Gateway', 'JWT authorizer'), 'fn': N(600, 270, 'lambda', 'jobs function', 'router'),
     'ddb': N(810, 270, 'dynamodb', 'DynamoDB')},
    [('user', 'cog', '1  sign in', {'via': [(62, 52)], 'seg': 1}),
     ('cog', 'user', '2  ID + access token', {'via': [(150, 74), (150, 175)], 'from': (318, 74), 'to': (106, 175), 'seg': 0, 'dy': 18}),
     ('user', 'api', '3  GET /jobs/42 + token', {'via': [(62, 302)], 'seg': 1}),
     ('api', 'cog', '4  token valid?', {'dash': True, 'anchor': 'start', 'dx': 8, 'dy': 4}),
     ('api', 'fn', '5  ANY /jobs/{proxy+}'),
     ('fn', 'ddb', '6  query')],
    'Sign-in flow: the browser signs in with Cognito, sends the token with each API call, API Gateway checks it, '
    'and the module function handles the route.')

f_signup = diagram(
    960, 400,
    {'user': N(30, 150, 'user', 'Browser'), 'cog': N(270, 150, 'cognito', 'Cognito', 'users pool'),
     'pre': N(540, 20, 'lambda', 'pre sign-up', 'country + limits'),
     'sms': N(540, 150, 'lambda', 'SMS sender', 'counts, decrypts'),
     'post': N(540, 280, 'lambda', 'post confirmation', 'creates profile'),
     'kms': N(840, 20, 'kms', 'KMS key', 'SMS codes'), 'ark': N(840, 150, 'sms', 'Arkesel', 'SMS to the phone'),
     'ddb': N(840, 280, 'dynamodb', 'DynamoDB', 'counters, profile')},
    [('user', 'cog', '1  sign up'),
     ('cog', 'pre', '2  allowed?', {'anchor': 'end', 'dx': -6}),
     ('cog', 'sms', '3  encrypted code'),
     ('sms', 'kms', 'decrypt', {'anchor': 'start', 'dx': 6}),
     ('sms', 'ark', '4  send'),
     ('cog', 'post', '5  confirmed', {'anchor': 'end', 'dx': -6, 'dy': 14}),
     ('post', 'ddb', 'USER#id / PROFILE')],
    'Registration: Cognito asks the pre sign-up trigger whether the phone number is allowed, passes its encrypted '
    'code to the SMS sender, which decrypts it and sends it through Arkesel, and after the code is confirmed the '
    'post confirmation trigger creates the profile.')

f_data = diagram(
    760, 330,
    {'user': N(30, 40, 'user', 'Browser'), 'fn': N(330, 40, 'lambda', 'professionals', 'function'),
     's3': N(330, 200, 's3', 'S3 uploads', 'versioned'), 'kms': N(630, 200, 'kms', 'KMS key', 'ID documents only'),
     'ddb': N(630, 40, 'dynamodb', 'DynamoDB', 'file record')},
    [('user', 'fn', '1  ask to upload', {'from': (106, 60), 'to': (318, 60)}),
     ('fn', 'user', '2  pre-signed URL', {'from': (318, 86), 'to': (106, 86), 'dy': 18}),
     ('user', 's3', '3  PUT the file straight to S3', {'via': [(62, 232)], 'seg': 1, 'hot': True}),
     ('s3', 'kms', 'encrypts ID docs'),
     ('fn', 'ddb', 'save record')],
    'File uploads: the function hands the browser a short-lived pre-signed URL and the browser uploads straight to S3. '
    'ID documents are encrypted with a KMS key only the professionals function can use.')

f_bg = diagram(
    960, 420,
    {'fn': N(30, 40, 'lambda', 'jobs, payments…', 'any function'), 'q': N(300, 40, 'sqs', 'Queue', 'payment-events, notifications'),
     'w': N(600, 40, 'lambda', 'workers', 'batches of 10'), 'dlq': N(300, 280, 'sqs', 'Dead-letter queue', 'kept 14 days'),
     'cw': N(600, 280, 'cloudwatch', 'Alarm', 'DLQ not empty'),
     'pay': N(860, 280, 'lambda', 'payments', 'release'), 'sch': N(860, 40, 'scheduler', 'Scheduler', 'one per payment')},
    [('fn', 'q', 'send message'), ('q', 'w', 'poll'),
     ('q', 'dlq', 'failed 5 times', {'anchor': 'start', 'dx': 8, 'dy': 4, 'hot': True}),
     ('dlq', 'cw', 'watched', {'dash': True}),
     ('sch', 'pay', 'at releaseAt', {'anchor': 'start', 'dx': 8, 'dy': 4})],
    'Background work: functions put messages on a queue, the workers function processes them in batches, '
    'and a message that fails five times moves to a dead-letter queue that raises an alarm. '
    'EventBridge Scheduler invokes the payments function when a held payment is due.')

f_watch = diagram(
    900, 200,
    {'fn': N(30, 40, 'lambda', 'Functions', '+ API Gateway'), 'cw': N(280, 40, 'cloudwatch', 'CloudWatch', 'logs, metrics, X-Ray'),
     'al': N(530, 40, 'cloudwatch', 'Alarms', 'errors, DLQ, 5xx'), 'sns': N(780, 40, 'sns', 'SNS topic', 'email')},
    [('fn', 'cw', 'logs + traces'), ('cw', 'al', 'threshold crossed'), ('al', 'sns', 'notify', {'hot': True})],
    'Monitoring: functions and the API send logs, metrics and traces to CloudWatch; alarms notify an SNS topic that emails the team.')

f_ship = diagram(
    1000, 430,
    {'dev': N(30, 40, 'github', 'Pull request'), 'ci': N(260, 40, 'actions', 'CI checks', 'lint, test, build, Trivy'),
     'main': N(490, 40, 'github', 'main', 'nothing deploys'), 'plan': N(490, 280, 'actions', 'Terraform plan', 'started by hand'),
     'st': N(260, 280, 's3', 'State bucket', 'state + saved plans'), 'ok': N(700, 280, 'check', 'Your approval', 'GitHub environment'),
     'aws': N(900, 280, 'cloud', 'AWS', 'apply + upload')},
    [('dev', 'ci', 'every push'), ('ci', 'main', 'merge'),
     ('main', 'plan', 'Run workflow', {'anchor': 'start', 'dx': 8, 'dy': 4}),
     ('plan', 'st', 'save plan', {'both': True, 'dash': True}),
     ('plan', 'ok', 'waits'), ('ok', 'aws', 'deploy role', {'hot': True})],
    'Shipping: every pull request runs the CI checks; merging deploys nothing. A person starts the Terraform workflow, '
    'which saves the plan, waits for approval, then applies it with the deploy role.')

PAGE = (HERE / 'template.html').read_text()
PAGE = (PAGE.replace('<!-- SYMBOLS -->', SYMBOLS).replace('<!-- OVERVIEW -->', overview)
        .replace('<!-- F_WEB -->', f_web).replace('<!-- F_AUTH -->', f_auth).replace('<!-- F_SIGNUP -->', f_signup).replace('<!-- F_DATA -->', f_data)
        .replace('<!-- F_BG -->', f_bg).replace('<!-- F_WATCH -->', f_watch).replace('<!-- F_SHIP -->', f_ship))
(HERE / 'index.html').write_text(PAGE)
print('wrote', HERE / 'index.html')
