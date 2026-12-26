addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  const url = new URL(request.url)
  const path = url.pathname

  
  // 获取KV命名空间
  const kv = MY_HOME_KV // 需在Workers dashboard中绑定
  if (!kv) {
    return new Response(JSON.stringify({ error: 'KV namespace not bound' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  
  // 检查登录状态（除了登录页面和API接口）
  if (path === '/manage' && !(await checkAuth(request, kv))) {
    return new Response(getLoginPage(), {
      status: 200,
      headers: { 'Content-Type': 'text/html' }
    })
  }
  
  // 处理登录请求
  if (path === '/login' && request.method === 'POST') {
    return await handleLogin(request, kv)
  }
  
  // 处理登出请求
  if (path === '/logout') {
    return new Response('', {
      status: 302,
      headers: {
        'Location': '/manage',
        'Set-Cookie': 'auth_token=; Path=/; Max-Age=0'
      }
    })
  }

  if (path === '/api/data' && request.method === 'GET') {
    try {
      // 从KV获取数据
      const data = await kv.get('portfolio_data', { type: 'json' })
      if (!data) {
        // 返回默认的空数据结构
        const defaultData = {
          data: {
            github: '',
            web_info: {},
            quoteData: '',
            timelineData: [],
            projectsData: [],
            sitesData: [],
            skillsData: [],
            socialData: [],
            tagsData: [],
            imagesData: [],
            profileData: {},
            locationData: {},
            pinnedData: {
              enabled: true,
              title: '',
              message: '',
              image: '',
              link: '',
              linkText: ''
            },
            messagesData: [],
            messagesSection: {
              title: '消息'
            },
            sectionVisibility: {
              basic: true,
              timeline: true,
              projects: true,
              sites: true,
              skills: true,
              social: true,
              tags: true,
              images: true,
              pinned: true,
              messages: true
            },
            ice: false,
            thema: false
          },
          last_time: null
        }
        return new Response(JSON.stringify(defaultData), {
          status: 200,
          headers: { 
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        })
      }
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      })
    } catch (error) {
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      })
    }
  }

  if (path === '/api/data' && request.method === 'POST') {
    // 检查是否已登录
    if (!(await checkAuth(request, kv))) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      })
    }
    
    try {
      const newData = await request.json()
      // 验证数据格式
      if (!newData.data || typeof newData.data !== 'object') {
        return new Response(JSON.stringify({ error: 'Invalid data format: data must be an object' }), {
          status: 400,
          headers: { 
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        })
      }
      // 设置默认字段
      const requiredFields = ['github', 'web_info', 'quoteData', 'timelineData', 'projectsData', 'sitesData', 'skillsData', 'socialData', 'tagsData', 'imagesData', 'profileData', 'locationData', 'pinnedData', 'messagesData', 'messagesSection', 'sectionVisibility', 'ice', 'thema'];
      for (const field of requiredFields) {
        if (!(field in newData.data)) {
          if (field === 'sectionVisibility') {
            newData.data[field] = {
              basic: true, timeline: true, projects: true, sites: true, skills: true,
              social: true, tags: true, images: true, pinned: true, messages: true
            };
          } else if (field === 'pinnedData') {
            newData.data[field] = { enabled: true, title: '', message: '', image: '', link: '', linkText: '' };
          } else if (field === 'messagesSection') {
            newData.data[field] = { title: '消息' };
          } else if (field.endsWith('Data')) {
            newData.data[field] = [];
          } else if (field === 'web_info' || field === 'profileData' || field === 'locationData') {
            newData.data[field] = {};
          } else if (field === 'ice' || field === 'thema') {
            newData.data[field] = false;
          } else {
            newData.data[field] = '';
          }
        }
      }
      // 添加最后更新时间
      newData.last_time = new Date().toISOString()
      
      // 存储到KV
      await kv.put('portfolio_data', JSON.stringify(newData))
      return new Response(JSON.stringify({ 
        message: 'Data updated successfully',
        last_time: newData.last_time
      }), {
        status: 200,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      })
    } catch (error) {
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      })
    }
  }

  // 密码修改API
  if (path === '/api/change-password' && request.method === 'POST') {
    // 检查是否已登录
    if (!(await checkAuth(request, kv))) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      })
    }
    
    try {
      const { username, password } = await request.json()
      if (!username || !password) {
        return new Response(JSON.stringify({ error: 'Username and password required' }), {
          status: 400,
          headers: { 
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        })
      }
      
      // 更新管理员凭证
      const newCreds = { username, password }
      await kv.put('admin_credentials', JSON.stringify(newCreds))
      
      return new Response(JSON.stringify({ message: 'Password updated successfully' }), {
        status: 200,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      })
    } catch (error) {
      return new Response(JSON.stringify({ error: 'Internal server error' }), {
        status: 500,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      })
    }
  }

  // IP获取API
  if (path === '/api/visitor-ip' && request.method === 'GET') {
    try {
      // 获取访客真实IP地址
      const clientIP = request.headers.get('CF-Connecting-IP') || 
                      request.headers.get('X-Forwarded-For') || 
                      request.headers.get('X-Real-IP') || 
                      '未知IP';

      // 获取国家信息（Cloudflare提供）
      const country = request.cf?.country || '未知';
      const city = request.cf?.city || '未知';
      const region = request.cf?.region || '未知';

      // 处理IPv6地址显示
      let displayIP = clientIP;
      if (clientIP.includes(':') && clientIP.length > 20) {
        displayIP = clientIP.substring(0, 26) + '...';
      }

      // 构建位置信息
      const locationParts = [country, region, city].filter(part => part && part !== '未知');
      const location = locationParts.length > 0 ? locationParts.join(' ') : '未知位置';

      const response = {
        ip: displayIP,
        fullIP: clientIP,
        country: country,
        region: region,
        city: city,
        location: location,
        displayText: `${displayIP}<br>(${location} 的好友)`
      };

      return new Response(JSON.stringify(response), {
        status: 200,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-cache'
        }
      });
    } catch (error) {
      return new Response(JSON.stringify({ 
        error: 'Failed to get IP information',
        ip: '无法获取IP地址',
        displayText: '无法获取IP地址'
      }), {
        status: 500,
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }
  }

  // 管理页面
  if (path === '/manage') {
    return new Response(getManagementPage(), {
      status: 200,
      headers: { 'Content-Type': 'text/html' }
    })
  }

  return new Response('Not found', { status: 404 })
}

// 检查认证状态
async function checkAuth(request, kv) {
  const cookieHeader = request.headers.get('Cookie')
  if (!cookieHeader) return false
  
  const cookies = Object.fromEntries(
    cookieHeader.split(';').map(cookie => {
      const trimmed = cookie.trim()
      const index = trimmed.indexOf('=')
      if(index > 0){
        return [trimmed.substring(0, index), trimmed.substring(index + 1)]
      }
      return ['', ''] 
    })
  )
  
  const authToken = cookies.auth_token
  if (!authToken) return false
  
  try {
    return await verifyToken(authToken, kv)
  } catch {
    return false
  }
}

// 生成带签名的token
async function generateToken(username, kv) {
  let secretKey = await kv.get('secret_key')
  if (!secretKey) {
    secretKey = Array.from(crypto.getRandomValues(new Uint8Array(32)))
      .map(b => b.toString(16).padStart(2, '0')).join('')
    await kv.put('secret_key', secretKey)
  }
  
  const payload = {
    username: username,
    timestamp: Date.now(),
    salt: Math.random().toString(36).substring(2)
  }
  
  const payloadStr = JSON.stringify(payload)
  const payloadBase64 = btoa(payloadStr)
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secretKey),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payloadBase64)
  )
  
  const signatureBase64 = btoa(String.fromCharCode(...new Uint8Array(signature)))
  
  return `${payloadBase64}.${signatureBase64}`
}

async function verifyToken(token, kv) {
  const parts = token.split('.')
  if (parts.length !== 2) return false
  
  const [payloadBase64, signatureBase64] = parts
  
  const secretKey = await kv.get('secret_key')
  if (!secretKey) return false
  
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secretKey),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    )
    
    const signature = Uint8Array.from(atob(signatureBase64), c => c.charCodeAt(0))
    
    const isValid = await crypto.subtle.verify(
      'HMAC',
      key,
      signature,
      new TextEncoder().encode(payloadBase64)
    )
    
    if (!isValid) return false
    const payload = JSON.parse(atob(payloadBase64))
    const now = Date.now()
    return (now - payload.timestamp) < 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

// 处理登录
async function handleLogin(request, kv) {
  try {
    const formData = await request.formData()
    const username = formData.get('username')
    const password = formData.get('password')

    let adminCreds = await kv.get('admin_credentials', { type: 'json' })
    if (!adminCreds) {
      adminCreds = {
        username: 'admin',
        password: 'admin123'
      }
      await kv.put('admin_credentials', JSON.stringify(adminCreds))
    }
    
    if (username === adminCreds.username && password === adminCreds.password) {
      const token = await generateToken(username, kv)
      
      return new Response('', {
        status: 302,
        headers: {
          'Location': '/manage',
          'Set-Cookie': `auth_token=${token}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Strict`
        }
      })
    } else {
      return new Response(getLoginPage('用户名或密码错误'), {
        status: 200,
        headers: { 'Content-Type': 'text/html' }
      })
    }
  } catch (error) {
    return new Response(getLoginPage('登录失败，请重试'), {
      status: 200,
      headers: { 'Content-Type': 'text/html' }
    })
  }
}

// 登录页面
function getLoginPage(errorMessage = '') {
  return `
  <!DOCTYPE html>
  <html lang="zh-CN">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>登录 - Home管理</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
    <link rel="shortcut icon" href="https://blog.loadke.tech/assets/img/favico1n.png">
    <style>
      .form-input {
        border: 1px solid #d1d5db;
        transition: border-color 0.2s ease;
      }
      .form-input:focus {
        outline: none;
        border-color: #6b7280;
        box-shadow: 0 0 0 1px #6b7280;
      }
      .btn {
        transition: all 0.2s ease;
      }
      .btn:hover {
        transform: translateY(-1px);
      }
      .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 1000;
        max-width: 350px;
        padding: 12px 16px;
        border-radius: 6px;
        color: white;
        font-size: 14px;
        transform: translateX(100%);
        transition: transform 0.3s ease;
      }
      .notification.show {
        transform: translateX(0);
      }
      .notification.error {
        background-color: #dc2626;
      }
    </style>
  </head>
  <body class="bg-gray-50 min-h-screen flex items-center justify-center">
    <div class="bg-white rounded-lg shadow-lg p-6 w-full max-w-md">
      <h2 class="text-2xl font-medium text-gray-900 mb-4">登录</h2>
      ${errorMessage ? `<p class="text-red-600 text-sm mb-4">${errorMessage}</p>` : ''}
      <form action="/login" method="POST">
        <div class="mb-4">
          <label class="block text-sm text-gray-600 mb-1">用户名</label>
          <input type="text" name="username" class="form-input w-full px-3 py-2 rounded" required>
        </div>
        <div class="mb-4">
          <label class="block text-sm text-gray-600 mb-1">密码</label>
          <input type="password" name="password" class="form-input w-full px-3 py-2 rounded" required>
        </div>
        <button type="submit" class="btn w-full px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded">
          <i class="fas fa-sign-in-alt mr-1"></i>登录
        </button>
      </form>
    </div>
  </body>
  </html>
  `;
}

// 管理页面
function getManagementPage() {
  return `
  <!DOCTYPE html>
  <html lang="zh-CN">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Home管理</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
    <link rel="shortcut icon" href="https://blog.loadke.tech/assets/img/favico1n.png">
    <style>
      .tab-content { 
        display: none; 
      }
      .tab-content.active { 
        display: block; 
      }
      .tab-button.active { 
        background-color: #374151;
        color: white;
        border-color: #374151;
      }
      .tab-button {
        transition: all 0.2s ease;
      }
      .tab-button:hover {
        background-color: #f3f4f6;
        border-color: #d1d5db;
      }
      .tab-button.active:hover {
        background-color: #4b5563;
      }
      .form-input {
        border: 1px solid #d1d5db;
        transition: border-color 0.2s ease;
      }
      .form-input:focus {
        outline: none;
        border-color: #6b7280;
        box-shadow: 0 0 0 1px #6b7280;
      }
      .btn {
        transition: all 0.2s ease;
      }
      .btn:hover {
        transform: translateY(-1px);
      }
      .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 1000;
        max-width: 350px;
        padding: 12px 16px;
        border-radius: 6px;
        color: white;
        font-size: 14px;
        transform: translateX(100%);
        transition: transform 0.3s ease;
      }
      .notification.show {
        transform: translateX(0);
      }
      .notification.success { background-color: #059669; }
      .notification.error { background-color: #dc2626; }
      .notification.warning { background-color: #d97706; }
      .notification.info { background-color: #0891b2; }
      /* 排序：拖拽手柄与排序按钮 */
      .sortable-item { transition: box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease; }
      .sortable-item.sort-dragging { opacity: 0.45; }
      .sortable-item.sort-over { box-shadow: 0 -2px 0 0 #3b82f6; }
      .sort-handle {
        cursor: grab;
        user-select: none;
        color: #9ca3af;
        transition: color 0.15s ease;
      }
      .sort-handle:hover { color: #4b5563; }
      .sort-handle:active { cursor: grabbing; }
      .sort-btn {
        opacity: 0.55;
        transition: opacity 0.15s ease, background-color 0.15s ease;
      }
      .sortable-item:hover .sort-btn { opacity: 1; }
      .sort-btn:disabled { opacity: 0.2; cursor: not-allowed; }
    </style>
  </head>
  <body class="bg-gray-50 min-h-screen">
    <!-- 顶部导航 -->
    <nav class="bg-white shadow-sm border-b border-gray-200">
      <div class="max-w-6xl mx-auto px-4 py-3">
        <div class="flex justify-between items-center">
          <div class="flex items-center">
            <i class="fas fa-database text-gray-600 mr-2"></i>
            <h1 class="text-lg font-medium text-gray-900">Home管理</h1>
            <div class="ml-3 w-2 h-2 bg-green-500 rounded-full"></div>
          </div>
          <div class="flex items-center space-x-2">
            <a href="/logout" class="btn px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 rounded text-sm">
              <i class="fas fa-sign-out-alt mr-1"></i>登出
            </a>
          </div>
        </div>
      </div>
    </nav>
  
    <div class="max-w-6xl mx-auto p-4">
      <!-- 状态面板 -->
      <div class="bg-white rounded-lg border border-gray-200 p-4 mb-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <span class="text-gray-500">状态:</span>
            <span id="dataStatus" class="ml-2 font-medium">等待加载</span>
          </div>
          <div>
            <span class="text-gray-500">最后更新:</span>
            <span id="lastUpdate" class="ml-2">--</span>
          </div>
          <div class="text-right">
            <button onclick="showPasswordModal()" class="btn px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-sm">
              <i class="fas fa-key mr-1"></i>修改密码
            </button>
          </div>
        </div>
      </div>
      
      <!-- 标签页 -->
      <div class="bg-white rounded-lg border border-gray-200 mb-4">
        <div class="border-b border-gray-200 p-4">
          <div class="flex flex-wrap gap-2">
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('basic')" class="tab-button px-3 py-1.5 text-sm">基本信息</button>
              <input type="checkbox" id="vis-basic" checked onchange="toggleSectionVisibility('basic', this.checked)" title="显示/隐藏主页基本信息" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('timeline')" class="tab-button px-3 py-1.5 text-sm">时间线</button>
              <input type="checkbox" id="vis-timeline" checked onchange="toggleSectionVisibility('timeline', this.checked)" title="显示/隐藏主页时间线" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('projects')" class="tab-button px-3 py-1.5 text-sm">项目</button>
              <input type="checkbox" id="vis-projects" checked onchange="toggleSectionVisibility('projects', this.checked)" title="显示/隐藏主页项目集" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('sites')" class="tab-button px-3 py-1.5 text-sm">站点</button>
              <input type="checkbox" id="vis-sites" checked onchange="toggleSectionVisibility('sites', this.checked)" title="显示/隐藏主页站点" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('skills')" class="tab-button px-3 py-1.5 text-sm">技能</button>
              <input type="checkbox" id="vis-skills" checked onchange="toggleSectionVisibility('skills', this.checked)" title="显示/隐藏主页技能栈" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('social')" class="tab-button px-3 py-1.5 text-sm">社交</button>
              <input type="checkbox" id="vis-social" checked onchange="toggleSectionVisibility('social', this.checked)" title="显示/隐藏主页社交链接" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('tags')" class="tab-button px-3 py-1.5 text-sm">标签</button>
              <input type="checkbox" id="vis-tags" checked onchange="toggleSectionVisibility('tags', this.checked)" title="显示/隐藏主页个人标签" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('images')" class="tab-button px-3 py-1.5 text-sm">图片</button>
              <input type="checkbox" id="vis-images" checked onchange="toggleSectionVisibility('images', this.checked)" title="显示/隐藏主页自定义头像与背景图" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('pinned')" class="tab-button px-3 py-1.5 text-sm">置顶栏</button>
              <input type="checkbox" id="vis-pinned" checked onchange="toggleSectionVisibility('pinned', this.checked)" title="显示/隐藏主页置顶栏" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <div class="inline-flex items-center border border-gray-300 rounded bg-white overflow-hidden">
              <button onclick="showTab('messages')" class="tab-button px-3 py-1.5 text-sm">消息</button>
              <input type="checkbox" id="vis-messages" checked onchange="toggleSectionVisibility('messages', this.checked)" title="显示/隐藏主页消息区" class="mx-2 w-3.5 h-3.5 cursor-pointer">
            </div>
            <button onclick="showTab('json')" class="tab-button px-3 py-1.5 border border-gray-300 rounded text-sm">JSON</button>
            <div class="ml-auto flex items-center gap-2">
              <label class="inline-flex items-center text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded cursor-pointer">
                <input type="checkbox" id="iceToggle" class="mr-2">
                开启夏日空调（ice）
              </label>
              <label class="inline-flex items-center text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded cursor-pointer">
                <input type="checkbox" id="themaToggle" class="mr-2">
                开启背景切换（thema）
              </label>
            </div>
          </div>

        </div>
  
        <!-- 基本信息 -->
        <div id="basic" class="tab-content p-4">
          <h3 class="font-medium text-gray-900 mb-4">基本信息</h3>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm text-gray-600 mb-1">GitHub用户名</label>
              <input type="text" id="github" class="form-input w-full px-3 py-2 rounded">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">网站标题</label>
              <input type="text" id="webTitle" class="form-input w-full px-3 py-2 rounded">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">网站图标URL</label>
              <input type="text" id="webIcon" class="form-input w-full px-3 py-2 rounded">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">状态标题</label>
              <input type="text" id="statusTitle" class="form-input w-full px-3 py-2 rounded" placeholder="Full Stack Developer">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">状态表情</label>
              <input type="text" id="statusEmoji" class="form-input w-full px-3 py-2 rounded" placeholder="😊">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">位置</label>
              <input type="text" id="locationPlace" class="form-input w-full px-3 py-2 rounded" placeholder="China-AnyWhere">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">工作状态</label>
              <input type="text" id="workStatus" class="form-input w-full px-3 py-2 rounded" placeholder="流浪">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">头像装饰表情（用逗号分隔）</label>
              <input type="text" id="avatarDecorations" class="form-input w-full px-3 py-2 rounded" placeholder="🦄,😊,🎯">
            </div>
            <div class="lg:col-span-2">
              <label class="block text-sm text-gray-600 mb-1">个人引言</label>
              <textarea id="quote" class="form-input w-full px-3 py-2 rounded h-20 resize-none"></textarea>
            </div>
          </div>
        </div>


        <!-- 时间线 -->
        <div id="timeline" class="tab-content p-4">
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-medium text-gray-900">时间线管理</h3>
            <button onclick="addTimelineItem()" class="btn px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-sm">
              <i class="fas fa-plus mr-1"></i>添加
            </button>
          </div>
          <div id="timelineList" class="space-y-3" data-sort-list="timelineData"></div>
        </div>
  
        <!-- 项目 -->
        <div id="projects" class="tab-content p-4">
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-medium text-gray-900">项目管理</h3>
            <button onclick="addProject()" class="btn px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-sm">
              <i class="fas fa-plus mr-1"></i>添加
            </button>
          </div>
          <div id="projectsList" class="space-y-3" data-sort-list="projectsData"></div>
        </div>
  
        <!-- 站点 -->
        <div id="sites" class="tab-content p-4">
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-medium text-gray-900">站点管理</h3>
            <button onclick="addSite()" class="btn px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-sm">
              <i class="fas fa-plus mr-1"></i>添加
            </button>
          </div>
          <div id="sitesList" class="space-y-3" data-sort-list="sitesData"></div>
        </div>
  
        <!-- 技能 -->
        <div id="skills" class="tab-content p-4">
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-medium text-gray-900">技能管理</h3>
            <button onclick="addSkill()" class="btn px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-sm">
              <i class="fas fa-plus mr-1"></i>添加
            </button>
          </div>
          <div id="skillsList" class="space-y-3" data-sort-list="skillsData"></div>
        </div>
  
        <!-- 社交 -->
        <div id="social" class="tab-content p-4">
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-medium text-gray-900">社交链接</h3>
            <button onclick="addSocial()" class="btn px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-sm">
              <i class="fas fa-plus mr-1"></i>添加
            </button>
          </div>
          <div id="socialList" class="space-y-3" data-sort-list="socialData"></div>
        </div>
  
        <!-- 标签 -->
        <div id="tags" class="tab-content p-4">
          <h3 class="font-medium text-gray-900 mb-4">标签管理</h3>
          <div class="flex gap-2 mb-4">
            <input type="text" id="newTag" placeholder="输入标签名称" class="form-input flex-1 px-3 py-2 rounded">
            <button onclick="addTag()" class="btn px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded text-sm">添加</button>
          </div>
          <div id="tagsList" class="flex flex-wrap gap-2" data-sort-list="tagsData"></div>
        </div>
  
        <!-- 图片 -->
        <div id="images" class="tab-content p-4">
          <h3 class="font-medium text-gray-900 mb-4">图片设置</h3>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm text-gray-600 mb-1">头像URL</label>
              <input type="text" id="avatar" class="form-input w-full px-3 py-2 rounded">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">背景图片URL</label>
              <input type="text" id="bgImage" class="form-input w-full px-3 py-2 rounded">
            </div>
          </div>
        </div>
  
        <!-- 置顶栏 -->
        <div id="pinned" class="tab-content p-4">
          <h3 class="font-medium text-gray-900 mb-1">置顶栏设置</h3>
          <p class="text-sm text-gray-500 mb-4">显示在页面左侧栏顶部的公告卡片，支持自定义标题、消息、图片和跳转链接。</p>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm text-gray-600 mb-1">置顶标题</label>
              <input type="text" id="pinnedTitle" class="form-input w-full px-3 py-2 rounded" placeholder="置顶公告">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">置顶图片URL</label>
              <input type="text" id="pinnedImage" class="form-input w-full px-3 py-2 rounded" placeholder="https://.../image.png">
            </div>
            <div class="lg:col-span-2">
              <label class="block text-sm text-gray-600 mb-1">置顶消息</label>
              <textarea id="pinnedMessage" class="form-input w-full px-3 py-2 rounded h-24 resize-none" placeholder="想对访客说的话..."></textarea>
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">跳转链接（可选）</label>
              <input type="text" id="pinnedLink" class="form-input w-full px-3 py-2 rounded" placeholder="https://...">
            </div>
            <div>
              <label class="block text-sm text-gray-600 mb-1">链接文字</label>
              <input type="text" id="pinnedLinkText" class="form-input w-full px-3 py-2 rounded" placeholder="查看详情">
            </div>
            <div class="lg:col-span-2">
              <label class="inline-flex items-center text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded cursor-pointer">
                <input type="checkbox" id="pinnedEnabled" onchange="toggleSectionVisibility('pinned', this.checked)" class="mr-2">
                显示置顶栏
              </label>
            </div>
          </div>
        </div>

        <!-- 消息 -->
        <div id="messages" class="tab-content p-4">
          <div class="flex justify-between items-center mb-4">
            <h3 class="font-medium text-gray-900">消息管理</h3>
            <button onclick="addMessage()" class="btn px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-sm">
              <i class="fas fa-plus mr-1"></i>添加
            </button>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
            <div>
              <label class="block text-sm text-gray-600 mb-1">消息区标题</label>
              <input type="text" id="messagesTitle" class="form-input w-full px-3 py-2 rounded" placeholder="消息">
            </div>
          </div>
          <div id="messagesList" class="space-y-3" data-sort-list="messagesData"></div>
        </div>

        <!-- JSON编辑 -->
        <div id="json" class="tab-content p-4">
          <h3 class="font-medium text-gray-900 mb-4">JSON编辑器</h3>
          <div class="mb-4">
            <textarea id="dataInput" class="form-input w-full h-80 px-3 py-2 rounded font-mono text-sm resize-none" placeholder="JSON数据将显示在这里..."></textarea>
          </div>
          <div class="flex flex-wrap gap-2">
            <button onclick="loadJsonData()" class="btn px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-sm">
              <i class="fas fa-download mr-1"></i>加载数据
            </button>
            <button onclick="saveJsonData()" class="btn px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded text-sm">
              <i class="fas fa-save mr-1"></i>保存数据
            </button>
            <button onclick="exportToJson()" class="btn px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded text-sm">
              <i class="fas fa-export mr-1"></i>导出表单
            </button>
          </div>
        </div>
      </div>
  
      <!-- 操作按钮 -->
      <div class="bg-white rounded-lg border border-gray-200 p-4 text-center">
        <div class="flex flex-col sm:flex-row gap-2 justify-center">
          <button onclick="loadAllData()" class="btn px-6 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded">
            <i class="fas fa-sync mr-1"></i>重新加载
          </button>
          <button onclick="saveAllData()" class="btn px-6 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded">
            <i class="fas fa-save mr-1"></i>保存所有更改
          </button>
        </div>
      </div>
    </div>
  
    <!-- 密码修改模态框 -->
    <div id="passwordModal" class="fixed inset-0 bg-black bg-opacity-50 hidden items-center justify-center z-50 p-4">
      <div class="bg-white rounded-lg shadow-lg w-full max-w-md">
        <div class="p-4 border-b border-gray-200">
          <h3 class="font-medium text-gray-900">修改登录信息</h3>
        </div>
        <div class="p-4 space-y-3">
          <div>
            <label class="block text-sm text-gray-600 mb-1">新用户名</label>
            <input type="text" id="newUsername" class="form-input w-full px-3 py-2 rounded">
          </div>
          <div>
            <label class="block text-sm text-gray-600 mb-1">新密码</label>
            <input type="password" id="newPassword" class="form-input w-full px-3 py-2 rounded">
          </div>
          <div>
            <label class="block text-sm text-gray-600 mb-1">确认密码</label>
            <input type="password" id="confirmPassword" class="form-input w-full px-3 py-2 rounded">
          </div>
          <div class="bg-yellow-50 border border-yellow-200 rounded p-3 text-sm text-yellow-800">
            注意：修改后需要重新登录，密码长度不少于6位
          </div>
        </div>
        <div class="p-4 border-t border-gray-200 flex gap-2">
          <button onclick="hidePasswordModal()" class="flex-1 btn px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded">取消</button>
          <button onclick="changePassword()" class="flex-1 btn px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded">确认</button>
        </div>
      </div>
    </div>
  
  <script>
    let currentData = { data: {} };
  
    // 标签页切换
    function showTab(tabName, evt = null) {
      document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
      });
      document.querySelectorAll('.tab-button').forEach(btn => {
        btn.classList.remove('active');
      });
      
      document.getElementById(tabName).classList.add('active');
      if (evt) {
        evt.target.classList.add('active');
      } else {
        const button = document.querySelector(\`.tab-button[onclick="showTab('\${tabName}')"]\`);
        if (button) button.classList.add('active');
      }
    }

    // 主页各板块显示开关（默认全部打开）
    const SECTION_KEYS = ['basic', 'timeline', 'projects', 'sites', 'skills', 'social', 'tags', 'images', 'pinned', 'messages'];

    function toggleSectionVisibility(key, enabled) {
      if (!SECTION_KEYS.includes(key)) return;
      if (!currentData.data.sectionVisibility || typeof currentData.data.sectionVisibility !== 'object') {
        currentData.data.sectionVisibility = {};
      }
      currentData.data.sectionVisibility[key] = !!enabled;
      const visCheckbox = document.getElementById('vis-' + key);
      if (visCheckbox) visCheckbox.checked = !!enabled;
      if (key === 'pinned') {
        currentData.data.pinnedData = currentData.data.pinnedData || {};
        currentData.data.pinnedData.enabled = !!enabled;
        const pinnedCheckbox = document.getElementById('pinnedEnabled');
        if (pinnedCheckbox) pinnedCheckbox.checked = !!enabled;
        const visCheckbox = document.getElementById('vis-pinned');
        if (visCheckbox) visCheckbox.checked = !!enabled;
      }
    }

    // 加载数据
    async function loadAllData() {
      const statusEl = document.getElementById('dataStatus');
      const lastUpdateEl = document.getElementById('lastUpdate');
      
      statusEl.textContent = '加载中...';
      statusEl.className = 'ml-2 font-medium text-orange-600';
      
      try {
        const response = await fetch('/api/data');
        const data = await response.json();
        currentData = data;
        populateFields(data.data);
        
        statusEl.textContent = '数据已加载';
        statusEl.className = 'ml-2 font-medium text-green-600';
        
        // 显示从KV获取的最后更新时间
        if (data.last_time) {
          const lastTime = new Date(data.last_time);
          lastUpdateEl.textContent = lastTime.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit', 
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
        } else {
          lastUpdateEl.textContent = '从未更新';
        }
        
        showTab('basic');
        showNotification('数据加载成功', 'success');
      } catch (error) {
        statusEl.textContent = '加载失败';
        statusEl.className = 'ml-2 font-medium text-red-600';
        showNotification('加载失败: ' + error.message, 'error');
      }
    }
  
        // 填充表单
    function populateFields(data) {
      document.getElementById('github').value = data.github || '';
      document.getElementById('webTitle').value = data.web_info?.title || '';
            document.getElementById('webIcon').value = data.web_info?.icon || '';
      document.getElementById('quote').value = data.quoteData || '';

      // 布尔开关
      document.getElementById('iceToggle').checked = !!data.ice;
      document.getElementById('themaToggle').checked = !!data.thema;

      // 填充各板块显示开关（默认打开；兼容旧数据中的置顶栏开关）
      const visibility = data.sectionVisibility || {};
      currentData.data.sectionVisibility = currentData.data.sectionVisibility || {};
      SECTION_KEYS.forEach(key => {
        const checkbox = document.getElementById('vis-' + key);
        if (!checkbox) return;
        let enabled = visibility[key] !== false;
        if (key === 'pinned' && !(key in visibility) && data.pinnedData?.enabled === false) {
          enabled = false;
        }
        checkbox.checked = enabled;
        currentData.data.sectionVisibility[key] = enabled;
      });
      
      // 填充个人信息
      document.getElementById('statusTitle').value = data.profileData?.statusTitle || '';
      document.getElementById('statusEmoji').value = data.profileData?.statusEmoji || '';
      document.getElementById('locationPlace').value = data.locationData?.place || '';
      document.getElementById('workStatus').value = data.locationData?.workStatus || '';
      
      // 填充头像装饰
      if (data.profileData?.avatarDecorations && Array.isArray(data.profileData.avatarDecorations)) {
        document.getElementById('avatarDecorations').value = data.profileData.avatarDecorations.join(',');
      }

      const avatar = data.imagesData?.find(img => img.avatar);
      const bgImage = data.imagesData?.find(img => img.bg_image);
      document.getElementById('avatar').value = avatar?.avatar || '';
      document.getElementById('bgImage').value = bgImage?.bg_image || '';

      // 填充置顶栏
      const pinned = data.pinnedData || {};
      document.getElementById('pinnedTitle').value = pinned.title || '';
      document.getElementById('pinnedMessage').value = pinned.message || '';
      document.getElementById('pinnedImage').value = pinned.image || '';
      document.getElementById('pinnedLink').value = pinned.link || '';
      document.getElementById('pinnedLinkText').value = pinned.linkText || '';
      document.getElementById('pinnedEnabled').checked = pinned.enabled !== false;

      // 填充消息区
      document.getElementById('messagesTitle').value = data.messagesSection?.title || '';

      renderTimeline(data.timelineData || []);
      renderProjects(data.projectsData || []);
      renderSites(data.sitesData || []);
      renderSkills(data.skillsData || []);
      renderSocial(data.socialData || []);
      renderTags(data.tagsData || []);
      renderMessages(data.messagesData || []);
    }
  
    // 渲染时间线
    function renderTimeline(timeline) {
      const container = document.getElementById('timelineList');
      container.innerHTML = '';
      timeline.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'bg-gray-50 border border-gray-200 rounded p-3 sortable-item';
        div.dataset.index = index;
        div.dataset.list = 'timelineData';
                 div.innerHTML = \`
           <div class="flex flex-wrap gap-2 items-center">
             <span draggable="true" class="sort-handle mr-1 select-none" title="拖动排序"><i class="fas fa-grip-vertical"></i></span>
             <input type="text" value="\${item.title}" onchange="updateTimelineTitle(\${index}, this.value)" 
                    placeholder="事件标题" class="form-input flex-1 min-w-0 px-2 py-1 rounded text-sm">
             <input type="date" value="\${item.date}" onchange="updateTimelineDate(\${index}, this.value)" 
                    class="form-input w-auto px-2 py-1 rounded text-sm">
             <button onclick="moveItem('timelineData', \${index}, -1)" title="上移" \${index === 0 ? 'disabled' : ''}
                     class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
               <i class="fas fa-arrow-up"></i>
             </button>
             <button onclick="moveItem('timelineData', \${index}, 1)" title="下移" \${index === timeline.length - 1 ? 'disabled' : ''}
                     class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
               <i class="fas fa-arrow-down"></i>
             </button>
             <button onclick="removeTimelineItem(\${index})" 
                     class="btn px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-xs whitespace-nowrap">
               <i class="fas fa-trash mr-1"></i>删除
             </button>
           </div>
         \`;
        container.appendChild(div);
      });
    }
  
    // 渲染项目
    function renderProjects(projects) {
      const container = document.getElementById('projectsList');
      container.innerHTML = '';
      projects.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'bg-gray-50 border border-gray-200 rounded p-3 sortable-item';
        div.dataset.index = index;
        div.dataset.list = 'projectsData';
                 div.innerHTML = \`
           <div class="flex flex-wrap gap-2 mb-2 items-center">
             <span draggable="true" class="sort-handle mr-1 select-none" title="拖动排序"><i class="fas fa-grip-vertical"></i></span>
             <input type="text" value="\${item.name}" onchange="updateProjectName(\${index}, this.value)" 
                    placeholder="项目名称" class="form-input flex-1 min-w-0 px-2 py-1 rounded text-sm">
             <input type="text" value="\${item.url}" onchange="updateProjectUrl(\${index}, this.value)" 
                    placeholder="项目链接" class="form-input flex-1 min-w-0 px-2 py-1 rounded text-sm">
             <input type="text" value="\${item.icon}" data-project-icon-index="\${index}" oninput="updateProjectIcon(\${index}, this.value)"
                    placeholder="图标 URL 或 Font Awesome 类名" class="form-input flex-1 min-w-0 px-2 py-1 rounded text-sm">
             <button onclick="moveItem('projectsData', \${index}, -1)" title="上移" \${index === 0 ? 'disabled' : ''}
                     class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
               <i class="fas fa-arrow-up"></i>
             </button>
             <button onclick="moveItem('projectsData', \${index}, 1)" title="下移" \${index === projects.length - 1 ? 'disabled' : ''}
                     class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
               <i class="fas fa-arrow-down"></i>
             </button>
             <button onclick="removeProject(\${index})" 
                     class="btn px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-xs whitespace-nowrap">
               <i class="fas fa-trash mr-1"></i>删除
             </button>
           </div>
           <textarea onchange="updateProjectDesc(\${index}, this.value)" 
                     placeholder="项目描述" class="form-input w-full px-2 py-1 rounded text-sm h-16 resize-none">\${item.desc}</textarea>
         \`;
        container.appendChild(div);
      });
    }
  
    // 渲染站点
    function renderSites(sites) {
      const container = document.getElementById('sitesList');
      container.innerHTML = '';
      sites.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'bg-gray-50 border border-gray-200 rounded p-3 sortable-item';
        div.dataset.index = index;
        div.dataset.list = 'sitesData';
                 div.innerHTML = \`
           <div class="flex flex-wrap gap-2 mb-2 items-center">
             <span draggable="true" class="sort-handle mr-1 select-none" title="拖动排序"><i class="fas fa-grip-vertical"></i></span>
             <input type="text" value="\${item.name}" onchange="updateSiteName(\${index}, this.value)" 
                    placeholder="站点名称" class="form-input flex-1 min-w-0 px-2 py-1 rounded text-sm">
             <input type="text" value="\${item.url}" onchange="updateSiteUrl(\${index}, this.value)" 
                    placeholder="站点链接" class="form-input flex-1 min-w-0 px-2 py-1 rounded text-sm">
             <input type="text" value="\${item.icon}" data-site-icon-index="\${index}" oninput="updateSiteIcon(\${index}, this.value)"
                    placeholder="图标 URL 或 Font Awesome 类名" class="form-input flex-1 min-w-0 px-2 py-1 rounded text-sm">
             <button onclick="moveItem('sitesData', \${index}, -1)" title="上移" \${index === 0 ? 'disabled' : ''}
                     class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
               <i class="fas fa-arrow-up"></i>
             </button>
             <button onclick="moveItem('sitesData', \${index}, 1)" title="下移" \${index === sites.length - 1 ? 'disabled' : ''}
                     class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
               <i class="fas fa-arrow-down"></i>
             </button>
             <button onclick="removeSite(\${index})" 
                     class="btn px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-xs whitespace-nowrap">
               <i class="fas fa-trash mr-1"></i>删除
             </button>
           </div>
           <textarea onchange="updateSiteDesc(\${index}, this.value)" 
                     placeholder="站点描述" class="form-input w-full px-2 py-1 rounded text-sm h-16 resize-none">\${item.desc}</textarea>
         \`;
        container.appendChild(div);
      });
    }
  
    // 渲染技能
    function renderSkills(skills) {
      const container = document.getElementById('skillsList');
      container.innerHTML = '';
      skills.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'bg-gray-50 border border-gray-200 rounded p-3 sortable-item';
        div.dataset.index = index;
        div.dataset.list = 'skillsData';
        div.innerHTML = \`
          <div class="flex gap-3 items-center">
            <span draggable="true" class="sort-handle select-none" title="拖动排序"><i class="fas fa-grip-vertical"></i></span>
            <input type="text" value="\${item.name}" onchange="updateSkillName(\${index}, this.value)" 
                   placeholder="技能名称" class="form-input flex-1 px-2 py-1 rounded text-sm">
            <input type="text" value="\${item.icon}" data-skill-icon-index="\${index}" oninput="updateSkillIcon(\${index}, this.value)"
                   placeholder="图标 URL 或 Font Awesome 类名" class="form-input flex-1 px-2 py-1 rounded text-sm">
            <button onclick="moveItem('skillsData', \${index}, -1)" title="上移" \${index === 0 ? 'disabled' : ''}
                    class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
              <i class="fas fa-arrow-up"></i>
            </button>
            <button onclick="moveItem('skillsData', \${index}, 1)" title="下移" \${index === skills.length - 1 ? 'disabled' : ''}
                    class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
              <i class="fas fa-arrow-down"></i>
            </button>
            <button onclick="removeSkill(\${index})" 
                    class="btn px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-xs">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        \`;
        container.appendChild(div);
      });
    }
  
    // 渲染社交
    function renderSocial(social) {
      const container = document.getElementById('socialList');
      container.innerHTML = '';
      social.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'bg-gray-50 border border-gray-200 rounded p-3 sortable-item';
        div.dataset.index = index;
        div.dataset.list = 'socialData';
        div.innerHTML = \`
          <div class="flex gap-3 items-center">
            <span draggable="true" class="sort-handle select-none" title="拖动排序"><i class="fas fa-grip-vertical"></i></span>
            <input type="text" value="\${item.url}" onchange="updateSocialUrl(\${index}, this.value)" 
                   placeholder="链接地址" class="form-input flex-1 px-2 py-1 rounded text-sm">
            <input type="text" value="\${item.ico}" data-social-icon-index="\${index}" oninput="updateSocialIcon(\${index}, this.value)"
                   placeholder="图标 URL 或 Font Awesome 类名（深色模式）" class="form-input flex-1 px-2 py-1 rounded text-sm">
            <button onclick="moveItem('socialData', \${index}, -1)" title="上移" \${index === 0 ? 'disabled' : ''}
                    class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
              <i class="fas fa-arrow-up"></i>
            </button>
            <button onclick="moveItem('socialData', \${index}, 1)" title="下移" \${index === social.length - 1 ? 'disabled' : ''}
                    class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
              <i class="fas fa-arrow-down"></i>
            </button>
            <button onclick="removeSocial(\${index})" 
                    class="btn px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-xs">
              <i class="fas fa-trash"></i>
            </button>
          </div>
          <div class="mt-2 flex gap-3 items-center pl-6">
            <label class="flex items-center gap-1.5 text-xs text-gray-700 whitespace-nowrap cursor-pointer select-none">
              <input type="checkbox" \${item.lightModeIconEnabled ? 'checked' : ''}
                     onchange="toggleSocialLightIcon(\${index}, this.checked)" class="form-checkbox">
              深浅模式使用不同图片
            </label>
            <input type="text" value="\${item.lightIco || ''}" data-social-light-icon-index="\${index}"
                   oninput="updateSocialLightIcon(\${index}, this.value)"
                   placeholder="浅色模式图片 URL 或 Font Awesome 类名"
                   style="\${item.lightModeIconEnabled ? '' : 'display:none;'}"
                   class="form-input flex-1 px-2 py-1 rounded text-sm">
          </div>
        \`;
        container.appendChild(div);
      });
    }
  
    // 渲染标签
    function renderTags(tags) {
      const container = document.getElementById('tagsList');
      container.innerHTML = '';
      if (tags.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-sm">暂无标签</p>';
        return;
      }
      tags.forEach((tag, index) => {
        const span = document.createElement('span');
        span.className = 'inline-flex items-center bg-gray-100 text-gray-800 px-2 py-1 rounded text-sm sortable-item';
        span.dataset.index = index;
        span.dataset.list = 'tagsData';
        span.innerHTML = \`
          <span draggable="true" class="sort-handle select-none mr-1" title="拖动排序"><i class="fas fa-grip-vertical text-xs"></i></span>
          \${tag}
          <button onclick="moveItem('tagsData', \${index}, -1)" title="上移" \${index === 0 ? 'disabled' : ''}
                  class="sort-btn ml-1 text-gray-500 hover:text-gray-800">
            <i class="fas fa-arrow-up text-xs"></i>
          </button>
          <button onclick="moveItem('tagsData', \${index}, 1)" title="下移" \${index === tags.length - 1 ? 'disabled' : ''}
                  class="sort-btn ml-1 text-gray-500 hover:text-gray-800">
            <i class="fas fa-arrow-down text-xs"></i>
          </button>
          <button onclick="removeTag(\${index})" class="ml-1 text-red-500 hover:text-red-700">
            <i class="fas fa-times text-xs"></i>
          </button>
        \`;
        container.appendChild(span);
      });
    }
  
    // 渲染消息
    function renderMessages(messages) {
      const container = document.getElementById('messagesList');
      container.innerHTML = '';
      if (!messages || messages.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-sm">暂无消息，点击右上角「添加」新建</p>';
        return;
      }
      messages.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'bg-gray-50 border border-gray-200 rounded p-3 sortable-item';
        div.dataset.index = index;
        div.dataset.list = 'messagesData';
        div.innerHTML = \`
          <div class="flex gap-3 items-start">
            <span draggable="true" class="sort-handle select-none mt-2" title="拖动排序"><i class="fas fa-grip-vertical"></i></span>
            <div class="flex-1 space-y-2">
              <div class="flex gap-2">
                <input type="text" value="\${item.title || ''}" onchange="updateMessageTitle(\${index}, this.value)"
                       placeholder="消息标题" class="form-input flex-1 px-2 py-1 rounded text-sm">
                <input type="text" value="\${item.date || ''}" onchange="updateMessageDate(\${index}, this.value)"
                       placeholder="日期(可选) 2026-01-01" class="form-input w-40 px-2 py-1 rounded text-sm">
              </div>
              <textarea onchange="updateMessageDesc(\${index}, this.value)"
                        placeholder="消息简介" class="form-input w-full px-2 py-1 rounded text-sm h-16 resize-none">\${item.desc || ''}</textarea>
              <div class="flex gap-2">
                <input type="text" value="\${item.url || ''}" onchange="updateMessageUrl(\${index}, this.value)"
                       placeholder="链接地址 https://..." class="form-input flex-1 px-2 py-1 rounded text-sm">
                <input type="text" value="\${item.linkText || ''}" onchange="updateMessageLinkText(\${index}, this.value)"
                       placeholder="链接文字(可选)" class="form-input w-40 px-2 py-1 rounded text-sm">
              </div>
              <div class="flex gap-2">
                <input type="text" value="\${item.icon || ''}" data-message-icon-index="\${index}" oninput="updateMessageIcon(\${index}, this.value)"
                       placeholder="图标 URL 或 Font Awesome 类名" class="form-input flex-1 px-2 py-1 rounded text-sm">
              </div>
            </div>
            <div class="flex flex-col gap-1">
              <button onclick="moveItem('messagesData', \${index}, -1)" title="上移" \${index === 0 ? 'disabled' : ''}
                      class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
                <i class="fas fa-arrow-up"></i>
              </button>
              <button onclick="moveItem('messagesData', \${index}, 1)" title="下移" \${index === messages.length - 1 ? 'disabled' : ''}
                      class="sort-btn px-1.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-xs">
                <i class="fas fa-arrow-down"></i>
              </button>
              <button onclick="removeMessage(\${index})"
                      class="btn px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded text-xs">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </div>
        \`;
        container.appendChild(div);
      });
    }

    // 添加函数
    function addMessage() {
      if (!currentData.data.messagesData) currentData.data.messagesData = [];
      currentData.data.messagesData.push({
        title: '新消息',
        desc: '',
        url: '',
        linkText: '',
        icon: 'fas fa-bullhorn',
        date: new Date().toISOString().split('T')[0]
      });
      renderMessages(currentData.data.messagesData);
    }

    function addTimelineItem() {
      if (!currentData.data.timelineData) currentData.data.timelineData = [];
      currentData.data.timelineData.push({ title: '新时间线', date: new Date().toISOString().split('T')[0] });
      renderTimeline(currentData.data.timelineData);
    }
  
    function addProject() {
      if (!currentData.data.projectsData) currentData.data.projectsData = [];
      currentData.data.projectsData.push({ name: '新项目', url: '', desc: '', icon: '' });
      renderProjects(currentData.data.projectsData);
    }
  
    function addSite() {
      if (!currentData.data.sitesData) currentData.data.sitesData = [];
      currentData.data.sitesData.push({ name: '新站点', url: '', desc: '', icon: '' });
      renderSites(currentData.data.sitesData);
    }
  
    function addSkill() {
      if (!currentData.data.skillsData) currentData.data.skillsData = [];
      currentData.data.skillsData.push({ name: '新技能', icon: '' });
      renderSkills(currentData.data.skillsData);
    }
  
    function addSocial() {
      if (!currentData.data.socialData) currentData.data.socialData = [];
      currentData.data.socialData.push({ url: '', ico: '', lightModeIconEnabled: false, lightIco: '' });
      renderSocial(currentData.data.socialData);
    }
  
    function addTag() {
      const input = document.getElementById('newTag');
      const tag = input.value.trim();
      if (tag) {
        if (!currentData.data.tagsData) currentData.data.tagsData = [];
        currentData.data.tagsData.push(tag);
        input.value = '';
        renderTags(currentData.data.tagsData);
      }
    }
  
    // 更新函数
    function updateMessageTitle(index, value) {
      currentData.data.messagesData[index].title = value;
    }
    function updateMessageDesc(index, value) {
      currentData.data.messagesData[index].desc = value;
    }
    function updateMessageUrl(index, value) {
      currentData.data.messagesData[index].url = value;
    }
    function updateMessageLinkText(index, value) {
      currentData.data.messagesData[index].linkText = value;
    }
    function updateMessageDate(index, value) {
      currentData.data.messagesData[index].date = value;
    }
    function updateMessageIcon(index, value) {
      currentData.data.messagesData[index].icon = value;
    }
    function removeMessage(index) {
      currentData.data.messagesData.splice(index, 1);
      renderMessages(currentData.data.messagesData);
    }
    function updateTimelineTitle(index, value) {
      currentData.data.timelineData[index].title = value;
    }
    function updateTimelineDate(index, value) {
      currentData.data.timelineData[index].date = value;
    }
    function updateProjectName(index, value) {
      currentData.data.projectsData[index].name = value;
    }
    function updateProjectUrl(index, value) {
      currentData.data.projectsData[index].url = value;
    }
    function updateProjectIcon(index, value) {
      currentData.data.projectsData[index].icon = value;
    }
    function updateProjectDesc(index, value) {
      currentData.data.projectsData[index].desc = value;
    }
    function updateSiteName(index, value) {
      currentData.data.sitesData[index].name = value;
    }
    function updateSiteUrl(index, value) {
      currentData.data.sitesData[index].url = value;
    }
    function updateSiteIcon(index, value) {
      currentData.data.sitesData[index].icon = value;
    }
    function updateSiteDesc(index, value) {
      currentData.data.sitesData[index].desc = value;
    }
    function updateSkillName(index, value) {
      currentData.data.skillsData[index].name = value;
    }
    function updateSkillIcon(index, value) {
      currentData.data.skillsData[index].icon = value;
    }
    function updateSocialUrl(index, value) {
      currentData.data.socialData[index].url = value;
    }
    function updateSocialIcon(index, value) {
      currentData.data.socialData[index].ico = value;
    }
    function toggleSocialLightIcon(index, checked) {
      if (!currentData.data.socialData[index]) return;
      currentData.data.socialData[index].lightModeIconEnabled = !!checked;
      const input = document.querySelector('[data-social-light-icon-index="' + index + '"]');
      if (input) input.style.display = checked ? '' : 'none';
    }
    function updateSocialLightIcon(index, value) {
      if (!currentData.data.socialData[index]) return;
      currentData.data.socialData[index].lightIco = value;
    }
  
    // ============ 排序功能 ============
    // 各列表对应的渲染函数，排序后重新渲染以刷新序号
    const SORTABLE_RENDERERS = {
      timelineData: renderTimeline,
      projectsData: renderProjects,
      sitesData: renderSites,
      skillsData: renderSkills,
      socialData: renderSocial,
      tagsData: renderTags,
      messagesData: renderMessages
    };

    // 上移 / 下移：direction 为 -1 或 1
    function moveItem(listKey, index, direction) {
      const list = currentData.data[listKey];
      if (!Array.isArray(list)) return;

      const target = index + direction;
      if (target < 0 || target >= list.length) return;

      const [moved] = list.splice(index, 1);
      list.splice(target, 0, moved);

      const renderer = SORTABLE_RENDERERS[listKey];
      if (renderer) renderer(list);
    }

    // 拖拽排序状态
    let draggedItem = null;

    function clearSortHighlight() {
      document.querySelectorAll('.sort-over').forEach(el => el.classList.remove('sort-over'));
    }

    // 事件委托：重新渲染列表后无需重新绑定
    document.addEventListener('dragstart', function(e) {
      const handle = e.target.closest('.sort-handle');
      if (!handle) return;

      draggedItem = handle.closest('.sortable-item');
      if (!draggedItem) return;

      draggedItem.classList.add('sort-dragging');
      e.dataTransfer.effectAllowed = 'move';
      // Firefox 需要设置数据才会触发拖拽
      e.dataTransfer.setData('text/plain', draggedItem.dataset.list + ':' + draggedItem.dataset.index);
    });

    document.addEventListener('dragend', function() {
      if (draggedItem) draggedItem.classList.remove('sort-dragging');
      clearSortHighlight();
      draggedItem = null;
    });

    document.addEventListener('dragover', function(e) {
      if (!draggedItem) return;
      const list = e.target.closest('[data-sort-list]');
      if (!list || list.dataset.sortList !== draggedItem.dataset.list) return;

      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      const target = e.target.closest('.sortable-item');
      clearSortHighlight();
      if (!target || target === draggedItem) return;
      target.classList.add('sort-over');
    });

    document.addEventListener('drop', function(e) {
      if (!draggedItem) return;
      const list = e.target.closest('[data-sort-list]');
      if (!list || list.dataset.sortList !== draggedItem.dataset.list) return;

      e.preventDefault();
      e.stopPropagation();

      const listKey = list.dataset.sortList;
      const data = currentData.data[listKey];
      if (!Array.isArray(data)) return;

      const items = Array.from(list.querySelectorAll('.sortable-item'));
      const fromIndex = items.indexOf(draggedItem);
      if (fromIndex < 0) return;

      const target = e.target.closest('.sortable-item');
      let insertIndex;

      if (!target || target === draggedItem) {
        // 落在列表空白处：移动到末尾
        insertIndex = data.length;
      } else {
        const toIndex = items.indexOf(target);
        if (toIndex < 0) return;

        // 移除源项后目标项的新下标
        const newTarget = toIndex > fromIndex ? toIndex - 1 : toIndex;

        // 依据鼠标落在目标项的上半部还是下半部，决定插入到目标之前还是之后
        const rect = target.getBoundingClientRect();
        const insertAfter = (e.clientY - rect.top) > rect.height / 2;

        insertIndex = insertAfter ? newTarget + 1 : newTarget;
      }

      const [moved] = data.splice(fromIndex, 1);
      data.splice(Math.max(0, Math.min(insertIndex, data.length)), 0, moved);

      clearSortHighlight();
      draggedItem = null;

      const renderer = SORTABLE_RENDERERS[listKey];
      if (renderer) renderer(data);
    });

    // 删除函数
    function removeTimelineItem(index) {
      currentData.data.timelineData.splice(index, 1);
      renderTimeline(currentData.data.timelineData);
    }
    function removeProject(index) {
      currentData.data.projectsData.splice(index, 1);
      renderProjects(currentData.data.projectsData);
    }
    function removeSite(index) {
      currentData.data.sitesData.splice(index, 1);
      renderSites(currentData.data.sitesData);
    }
    function removeSkill(index) {
      currentData.data.skillsData.splice(index, 1);
      renderSkills(currentData.data.skillsData);
    }
    function removeSocial(index) {
      currentData.data.socialData.splice(index, 1);
      renderSocial(currentData.data.socialData);
    }
    function removeTag(index) {
      currentData.data.tagsData.splice(index, 1);
      renderTags(currentData.data.tagsData);
    }
  
    // 保存前直接从输入框同步图标，避免输入事件未触发时丢失修改
    function syncIconInputs(attribute, collection, field) {
      if (!Array.isArray(collection)) return;
      document.querySelectorAll('[' + attribute + ']').forEach(input => {
        const index = Number(input.getAttribute(attribute));
        if (Number.isInteger(index) && collection[index]) {
          collection[index][field] = input.value.trim();
        }
      });
    }

        // 收集表单数据
    function collectFormData() {
      syncIconInputs('data-project-icon-index', currentData.data.projectsData, 'icon');
      syncIconInputs('data-site-icon-index', currentData.data.sitesData, 'icon');
      syncIconInputs('data-skill-icon-index', currentData.data.skillsData, 'icon');
      syncIconInputs('data-social-icon-index', currentData.data.socialData, 'ico');
      syncIconInputs('data-social-light-icon-index', currentData.data.socialData, 'lightIco');
      syncIconInputs('data-message-icon-index', currentData.data.messagesData, 'icon');

      currentData.data.github = document.getElementById('github').value;
      currentData.data.web_info = {
        title: document.getElementById('webTitle').value,
        icon: document.getElementById('webIcon').value
      };
      currentData.data.quoteData = document.getElementById('quote').value;

      // 收集开关
      currentData.data.ice = !!document.getElementById('iceToggle').checked;
      currentData.data.thema = !!document.getElementById('themaToggle').checked;

      // 收集个人信息数据
      currentData.data.profileData = {
        statusTitle: document.getElementById('statusTitle').value,
        statusEmoji: document.getElementById('statusEmoji').value,
        avatarDecorations: document.getElementById('avatarDecorations').value.split(',').map(s => s.trim()).filter(s => s)
      };

      // 收集位置信息数据
      currentData.data.locationData = {
        place: document.getElementById('locationPlace').value,
        workStatus: document.getElementById('workStatus').value
      };

      // 收集置顶栏数据
      currentData.data.pinnedData = {
        enabled: !!document.getElementById('pinnedEnabled').checked,
        title: document.getElementById('pinnedTitle').value.trim(),
        message: document.getElementById('pinnedMessage').value.trim(),
        image: document.getElementById('pinnedImage').value.trim(),
        link: document.getElementById('pinnedLink').value.trim(),
        linkText: document.getElementById('pinnedLinkText').value.trim()
      };

      // 收集消息区数据
      currentData.data.messagesSection = {
        title: document.getElementById('messagesTitle').value.trim()
      };

      const avatar = document.getElementById('avatar').value;
      const bgImage = document.getElementById('bgImage').value;
      currentData.data.imagesData = [];
      if (avatar) currentData.data.imagesData.push({ avatar });
      if (bgImage) currentData.data.imagesData.push({ bg_image: bgImage });

      // 收集各板块显示开关
      currentData.data.sectionVisibility = currentData.data.sectionVisibility || {};
      SECTION_KEYS.forEach(key => {
        const checkbox = document.getElementById('vis-' + key);
        if (checkbox) currentData.data.sectionVisibility[key] = !!checkbox.checked;
      });
      currentData.data.pinnedData.enabled = currentData.data.sectionVisibility.pinned !== false;
    }
  
    // 保存数据
    async function saveAllData() {
      const statusEl = document.getElementById('dataStatus');
      const lastUpdateEl = document.getElementById('lastUpdate');
      
      statusEl.textContent = '保存中...';
      statusEl.className = 'ml-2 font-medium text-orange-600';
      
      try {
        collectFormData();
        const response = await fetch('/api/data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentData)
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || '保存请求失败（HTTP ' + response.status + '）');
        }
        
        statusEl.textContent = '保存成功';
        statusEl.className = 'ml-2 font-medium text-green-600';
        
        // 使用服务器返回的更新时间
        if (result.last_time) {
          const lastTime = new Date(result.last_time);
          lastUpdateEl.textContent = lastTime.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit', 
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
          // 更新本地数据的时间戳
          currentData.last_time = result.last_time;
        } else {
          lastUpdateEl.textContent = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit', 
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
        }
        
        showNotification('保存成功', 'success');
      } catch (error) {
        statusEl.textContent = '保存失败';
        statusEl.className = 'ml-2 font-medium text-red-600';
        showNotification('保存失败: ' + error.message, 'error');
      }
    }
  
    // JSON 编辑功能
    async function loadJsonData() {
      try {
        const response = await fetch('/api/data');
        const data = await response.json();
        document.getElementById('dataInput').value = JSON.stringify(data, null, 2);
        showNotification('JSON数据加载成功', 'success');
      } catch (error) {
        showNotification('加载JSON失败: ' + error.message, 'error');
      }
    }
    
    async function saveJsonData() {
      try {
        const jsonText = document.getElementById('dataInput').value;
        if (!jsonText.trim()) {
          showNotification('请输入JSON数据', 'warning');
          return;
        }
        
        const data = JSON.parse(jsonText);
        const response = await fetch('/api/data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || '保存请求失败（HTTP ' + response.status + '）');
        }
        
        showNotification('JSON保存成功', 'success');
        currentData = data;
        populateFields(data.data);
        
        const statusEl = document.getElementById('dataStatus');
        const lastUpdateEl = document.getElementById('lastUpdate');
        statusEl.textContent = '数据已更新';
        statusEl.className = 'ml-2 font-medium text-green-600';
        
        // 使用服务器返回的更新时间
        if (result.last_time) {
          const lastTime = new Date(result.last_time);
          lastUpdateEl.textContent = lastTime.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit', 
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
          // 更新本地数据的时间戳
          currentData.last_time = result.last_time;
        } else {
          lastUpdateEl.textContent = new Date().toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit', 
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
        }
        
      } catch (error) {
        if (error instanceof SyntaxError) {
          showNotification('JSON格式错误', 'error');
        } else {
          showNotification('保存失败: ' + error.message, 'error');
        }
      }
    }
  
    function exportToJson() {
      collectFormData();
      document.getElementById('dataInput').value = JSON.stringify(currentData, null, 2);
      showNotification('已导出到JSON编辑器', 'success');
    }
    
    // 密码修改
    function showPasswordModal() {
      document.getElementById('passwordModal').style.display = 'flex';
    }
    
    function hidePasswordModal() {
      document.getElementById('passwordModal').style.display = 'none';
      document.getElementById('newUsername').value = '';
      document.getElementById('newPassword').value = '';
      document.getElementById('confirmPassword').value = '';
    }
    
    async function changePassword() {
      const newUsername = document.getElementById('newUsername').value.trim();
      const newPassword = document.getElementById('newPassword').value;
      const confirmPassword = document.getElementById('confirmPassword').value;
      
      if (!newUsername || !newPassword) {
        showNotification('用户名和密码不能为空', 'warning');
        return;
      }
      
      if (newPassword !== confirmPassword) {
        showNotification('两次输入的密码不一致', 'warning');
        return;
      }
      
      if (newPassword.length < 6) {
        showNotification('密码长度不能少于6位', 'warning');
        return;
      }
      
      try {
        const response = await fetch('/api/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: newUsername,
            password: newPassword
          })
        });
        
        const result = await response.json();
        if (response.ok) {
          showNotification('密码修改成功，3秒后跳转到登录页面', 'success');
          setTimeout(() => {
            window.location.href = '/logout';
          }, 3000);
        } else {
          showNotification(result.error || '修改失败', 'error');
        }
      } catch (error) {
        showNotification('修改失败: ' + error.message, 'error');
      }
    }
  
    // 通知系统
    function showNotification(message, type = 'info') {
      const notification = document.createElement('div');
      notification.className = \`notification \${type}\`;
      notification.innerHTML = \`
        <div class="flex items-center justify-between">
          <span>\${message}</span>
          <button onclick="this.parentElement.parentElement.remove()" class="ml-3 hover:opacity-75">
            <i class="fas fa-times"></i>
          </button>
        </div>
      \`;
      
      document.body.appendChild(notification);
      
      setTimeout(() => {
        notification.classList.add('show');
      }, 100);
      
      setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
          if (notification.parentNode) {
            notification.remove();
          }
        }, 300);
      }, 3000);
    }
    
    // 键盘快捷键
    document.addEventListener('keydown', function(e) {
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        saveAllData();
      }
      if (e.ctrlKey && e.key === 'r') {
        e.preventDefault();
        loadAllData();
      }
    });
  
    // 初始化
    document.addEventListener('DOMContentLoaded', function() {
      loadAllData();
    });
  </script>
  </body>
  </html>
  `;
}
