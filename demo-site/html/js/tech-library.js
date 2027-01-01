/* =========================================================================
   Central technology / skill library.

   One database drives category browsing, search, selection, custom skills,
   the "Selected Technologies" chips and the README badges - adding a skill
   here is the only edit needed to make it searchable everywhere.

   Entry shape:
       { name: 'Power BI', category: 'Data Analytics',
         aliases: ['powerbi', 'microsoft power bi'] }

   `aliases` are matched by the search box alongside the display name, so a
   skill can be found by its acronym, its compact spelling or an older name
   without creating a duplicate entry.
   ========================================================================= */
(function (global) {
    'use strict';

    /* Chip order. The first eight entries are the original category tabs and
       must never be reordered or dropped; the rest organise the expanded
       library. */
    const CATEGORIES = [
        { id: 'all', label: 'All' },
        { id: 'Languages', label: 'Languages' },
        { id: 'Frontend', label: 'Frontend' },
        { id: 'Backend', label: 'Backend' },
        { id: 'Database', label: 'Database' },
        { id: 'Cloud', label: 'Cloud' },
        { id: 'DevOps', label: 'DevOps' },
        { id: 'Tools', label: 'Tools' },
        { id: 'Data Analytics', label: 'Data Analytics' },
        { id: 'AI & ML', label: 'AI & ML' },
        { id: 'Data Engineering', label: 'Data Engineering' },
        { id: 'Mobile', label: 'Mobile' },
        { id: 'Security', label: 'Security' },
        { id: 'Testing', label: 'Testing' },
        { id: 'Development', label: 'Development' },
        { id: 'Professional', label: 'Professional' },
    ];

    /* Brand colours: used for the dot on the picker/selection chips and, when
       `readme-render.js` has no shields entry for a name, for the README
       badge fallback. Mirrored by `TECH_COLORS` in the Python generator. */
    const COLORS = {
        'Python': '#3776AB', 'JavaScript': '#F7DF1E', 'TypeScript': '#3178C6',
        'Java': '#E76F00', 'C++': '#00599C', 'C': '#A8B9CC', 'C#': '#68217A',
        'Go': '#00ADD8', 'Rust': '#DEA584', 'PHP': '#777BB4', 'Ruby': '#CC342D',
        'Swift': '#F05138', 'Kotlin': '#7F52FF', 'Dart': '#0175C2',
        'MATLAB': '#FF6347', 'Scala': '#DC322D', 'Bash': '#4EAA25',
        'PowerShell': '#5391FE', 'Objective-C': '#438EFF',
        'HTML': '#E34F26', 'CSS': '#1572B6', 'React': '#61DAFB',
        'Vue.js': '#4FC08D', 'Angular': '#DD0031', 'Svelte': '#FF3E00',
        'Next.js': '#B7B7B7', 'Astro': '#BC52EE', 'Tailwind CSS': '#38BDF8',
        'Bootstrap': '#7952B3', 'Material UI': '#007FFF', 'Chakra UI': '#319795',
        'jQuery': '#0769AD', 'Redux': '#764ABC', 'Redux Toolkit': '#764ABC',
        'Zustand': '#443E38', 'Vite': '#646CFF', 'Webpack': '#8DD6F9',
        'Babel': '#F9DC3C', 'Sass': '#CC6699', 'Less': '#1A33CC',
        'Node.js': '#339933', 'Express.js': '#B7B7B7', 'FastAPI': '#009688',
        'Django': '#44B78B', 'Flask': '#A1A1A1', 'Spring': '#6DB33F',
        'Spring Boot': '#6DB33F', 'Laravel': '#FF2D20', 'ASP.NET': '#512BD2',
        '.NET': '#512BD2', '.NET Core': '#512BD2', 'Ruby on Rails': '#CC0000',
        'GraphQL': '#E10098', 'REST API': '#4F9DFF', 'Pydantic': '#E92262',
        'Uvicorn': '#009688', 'Gunicorn': '#29BEB0',
        'PostgreSQL': '#4169E1', 'MySQL': '#4479A1', 'MongoDB': '#47A248',
        'Redis': '#DC382D', 'SQLite': '#6B8BC0', 'SQL': '#E38C00',
        'MariaDB': '#003545', 'Oracle': '#F80000', 'SQL Server': '#CC2927',
        'Firebase': '#FFCA28', 'Supabase': '#3ECF8E', 'Neo4j': '#008C19',
        'Cassandra': '#1287B1', 'DynamoDB': '#4053D3', 'Firestore': '#FFA000',
        'Elasticsearch': '#005571',
        'AWS': '#FF9900', 'Google Cloud': '#4285F4', 'Azure': '#0078D4',
        'Vercel': '#FFFFFF', 'Netlify': '#00C7B7', 'Render': '#46E3B7',
        'Heroku': '#4300D0', 'DigitalOcean': '#0080FF',
        'Docker': '#2496ED', 'Kubernetes': '#326CE5', 'Jenkins': '#D24939',
        'GitHub Actions': '#2088FF', 'CI/CD': '#FF6B00', 'Terraform': '#7B42BC',
        'Ansible': '#EE0000', 'Nginx': '#009639', 'Apache': '#D22128',
        'Prometheus': '#E6522C', 'Grafana': '#F46800', 'Helm': '#0F1689',
        'ArgoCD': '#EF7B4D', 'Linux': '#FCC624', 'Ubuntu': '#E95420',
        'Debian': '#A81D33',
        'Git': '#F05032', 'GitHub': '#C9D1D9', 'GitLab': '#FC6D26',
        'Bitbucket': '#0052CC', 'VS Code': '#007ACC', 'Vim': '#019733',
        'Visual Studio': '#5C2D91', 'PyCharm': '#3574A0',
        'IntelliJ IDEA': '#FE315D', 'Figma': '#F24E1E', 'Canva': '#00C4CC',
        'Docker Desktop': '#2496ED', 'npm': '#CB3837', 'yarn': '#2C8EBB',
        'pnpm': '#F69220', 'pip': '#3776AB', 'Conda': '#44A833',
        'Jupyter': '#F37726', 'Jupyter Notebook': '#F37726',
        'JupyterLab': '#F37726', 'Anaconda': '#44A833', 'Postman': '#FF6C37',
        'Insomnia': '#4000BF', 'Swagger': '#85EA2D',
        'Excel': '#217346', 'Microsoft Excel': '#217346',
        'Advanced Excel': '#217346', 'Power Query': '#217346',
        'Power Pivot': '#217346', 'Power BI': '#F2C811', 'Tableau': '#E97627',
        'Looker': '#4285F4', 'Looker Studio': '#4285F4',
        'NumPy': '#4D77CF', 'Pandas': '#E70488', 'Matplotlib': '#1F77B4',
        'Seaborn': '#4C72B0', 'Plotly': '#00CCBB', 'Scikit-learn': '#F7931E',
        'TensorFlow': '#FF6F00', 'PyTorch': '#EE4C2C', 'Keras': '#D00000',
        'OpenCV': '#5C3EE8', 'Hugging Face': '#FFD21E', 'spaCy': '#09A3D8',
        'Apache Spark': '#E25A1C', 'PySpark': '#E25A1C',
        'Android': '#3DDC84', 'Android Studio': '#3DDC84', 'Flutter': '#02569B',
        'React Native': '#61DAFB', 'Xcode': '#147EFB', 'Ionic': '#3880FF',
        'Selenium': '#43B02A', 'PyTest': '#0A9EDC', 'Jest': '#C21325',
        'Cypress': '#17202C', 'Playwright': '#2EAD33', 'JUnit': '#25A162',
        'OWASP': '#000000', 'Wireshark': '#1679A7', 'Kali Linux': '#557C94',
    };

    /* =====================================================================
       Central skill -> logo mapping.

       Every skill in every category resolves to a real, publicly accessible
       logo image here. Two sources are used, in priority order:

       1. skillicons.dev  ->  { i: '<slug>' }
          `https://skillicons.dev/icons?i=<slug>` renders the official
          technology logo as a square icon. Slugs come from the project's own
          icon directory (icons/<slug>.svg) and are the value after `i=`.

       2. shields.io      ->  { si: '<slug>' }  (Simple Icons slug)
          `https://img.shields.io/badge/<label>-<color>?logo=<slug>&logoColor=white`
          draws the same badge this generator has always shipped, now with the
          technology's real logo embedded. Used for the many skills skillicons
          does not publish (Power BI, Tableau, data/analytics concepts, ...).

       A skill that is in NEITHER map still renders: it falls back to the
       plain shields badge (label + brand colour) so the grid never shows a
       broken image or a bare text row. Keys are lowercased skill names,
       exactly like COLORS above; the lookup is name -> lowercased key, so a
       hand-typed "React.js" still finds "react".

       Both renderers (readme-render.js and readme_generator.py) read this
       same table, so the preview and the exported README emit identical
       image URLs.
       ===================================================================== */
    const SKILL_LOGOS = {
        /* ---- Languages ---- */
        'python': { i: 'python' }, 'javascript': { i: 'js' },
        'typescript': { i: 'ts' }, 'java': { i: 'java' },
        'c': { i: 'c' }, 'c++': { i: 'cpp' }, 'c#': { i: 'cs' },
        'go': { i: 'go' }, 'rust': { i: 'rust' }, 'php': { i: 'php' },
        'ruby': { i: 'ruby' }, 'swift': { i: 'swift' }, 'kotlin': { i: 'kotlin' },
        'dart': { i: 'dart' }, 'r': { i: 'r' }, 'matlab': { i: 'matlab' },
        'scala': { i: 'scala' }, 'perl': { i: 'perl' }, 'lua': { i: 'lua' },
        'objective-c': { i: 'apple' }, 'bash': { i: 'bash' },
        'powershell': { i: 'powershell' }, 'd': { si: 'd' },
        'solidity': { si: 'solidity' },

        /* ---- Frontend ---- */
        'html': { i: 'html' }, 'css': { i: 'css' }, 'react': { i: 'react' },
        'next.js': { i: 'nextjs' }, 'vue.js': { i: 'vue' }, 'angular': { i: 'angular' },
        'svelte': { i: 'svelte' }, 'astro': { i: 'astro' }, 'tailwind css': { i: 'tailwind' },
        'bootstrap': { i: 'bootstrap' }, 'material ui': { i: 'materialui' },
        'chakra ui': { si: 'chakraui' }, 'jquery': { i: 'jquery' },
        'redux': { i: 'redux' }, 'redux toolkit': { i: 'redux' },
        'zustand': { si: 'react' }, 'vite': { i: 'vite' }, 'webpack': { i: 'webpack' },
        'babel': { i: 'babel' }, 'sass': { i: 'sass' }, 'less': { i: 'less' },
        'graphql': { i: 'graphql' }, 'pug': { si: 'pug' },

        /* ---- Backend ---- */
        'node.js': { i: 'nodejs' }, 'express.js': { i: 'express' },
        'fastapi': { i: 'fastapi' }, 'django': { i: 'django' }, 'flask': { i: 'flask' },
        'spring': { i: 'spring' }, 'spring boot': { i: 'spring' },
        'laravel': { i: 'laravel' }, 'asp.net': { i: 'dotnet' }, '.net': { i: 'dotnet' },
        '.net core': { i: 'dotnet' }, 'ruby on rails': { i: 'rails' },
        'rest api': { si: 'go' }, 'websocket': { si: 'socketdotio' },
        'jwt': { si: 'jsonwebtokens' }, 'oauth': { si: 'oauth' },
        'pydantic': { si: 'pydantic' }, 'uvicorn': { si: 'fastapi' },
        'gunicorn': { si: 'gunicorn' },

        /* ---- Database ---- */
        'sql': { si: 'mysql' }, 'postgresql': { i: 'postgres' }, 'mysql': { i: 'mysql' },
        'sqlite': { i: 'sqlite' }, 'mongodb': { i: 'mongodb' }, 'redis': { i: 'redis' },
        'mariadb': { si: 'mariadb' }, 'oracle': { si: 'oracle' },
        'sql server': { si: 'microsoftsqlserver' }, 'firebase': { i: 'firebase' },
        'supabase': { i: 'supabase' }, 'neo4j': { si: 'neo4j' },
        'cassandra': { i: 'cassandra' }, 'dynamodb': { i: 'dynamodb' },
        'firestore': { si: 'firebase' }, 'elasticsearch': { i: 'elasticsearch' },
        'pl/sql': { si: 'oracle' },

        /* ---- Cloud ---- */
        'aws': { i: 'aws' }, 'amazon ec2': { i: 'aws' }, 'amazon s3': { i: 'aws' },
        'aws lambda': { i: 'aws' }, 'azure': { i: 'azure' },
        'google cloud': { i: 'gcp' }, 'vercel': { i: 'vercel' }, 'netlify': { i: 'netlify' },
        'render': { si: 'render' }, 'railway': { si: 'railway' }, 'heroku': { i: 'heroku' },
        'digitalocean': { si: 'digitalocean' }, 'cloudflare': { si: 'cloudflare' },

        /* ---- DevOps ---- */
        'docker': { i: 'docker' }, 'kubernetes': { i: 'kubernetes' },
        'jenkins': { i: 'jenkins' }, 'github actions': { i: 'githubactions' },
        'gitlab ci/cd': { i: 'gitlab' }, 'ci/cd': { i: 'githubactions' },
        'terraform': { i: 'terraform' }, 'ansible': { i: 'ansible' },
        'nginx': { i: 'nginx' }, 'apache': { si: 'apache' },
        'prometheus': { i: 'prometheus' }, 'grafana': { i: 'grafana' },
        'helm': { si: 'helm' }, 'argocd': { si: 'argo' }, 'linux': { i: 'linux' },
        'ubuntu': { i: 'ubuntu' }, 'debian': { i: 'debian' },
        'shell scripting': { i: 'bash' }, 'rabbitmq': { i: 'rabbitmq' },
        'vmware': { si: 'vmware' },

        /* ---- Tools ---- */
        'git': { i: 'git' }, 'github': { i: 'github' }, 'gitlab': { i: 'gitlab' },
        'bitbucket': { i: 'bitbucket' }, 'github pages': { i: 'github' },
        'vs code': { i: 'vscode' }, 'visual studio': { i: 'visualstudio' },
        'pycharm': { i: 'pycharm' }, 'intellij idea': { i: 'idea' },
        'eclipse': { i: 'eclipse' }, 'jupyter': { si: 'jupyter' },
        'postman': { i: 'postman' }, 'insomnia': { si: 'insomnia' },
        'swagger': { si: 'swagger' }, 'figma': { i: 'figma' }, 'canva': { si: 'canva' },
        'cursor': { si: 'cursor' }, 'docker desktop': { i: 'docker' },
        'npm': { i: 'npm' }, 'yarn': { i: 'yarn' }, 'pnpm': { i: 'pnpm' },
        'pip': { si: 'pypi' }, 'conda': { i: 'anaconda' }, 'vim': { i: 'vim' },
        'notion': { si: 'notion' }, 'slack': { si: 'slack' },
        'discord': { i: 'discord' }, 'trello': { si: 'trello' },

        /* ---- Data Analytics ---- */
        'excel': { si: 'microsoftexcel' }, 'microsoft excel': { si: 'microsoftexcel' },
        'advanced excel': { si: 'microsoftexcel' }, 'power query': { si: 'microsoftexcel' },
        'power pivot': { si: 'microsoftexcel' }, 'vba': { si: 'visualbasic' },
        'power bi': { si: 'powerbi' }, 'tableau': { si: 'tableau' },
        'looker': { si: 'looker' }, 'looker studio': { si: 'looker' },
        'qlik sense': { si: 'qlik' }, 'qlikview': { si: 'qlik' },
        'python for data analysis': { i: 'python' }, 'numpy': { si: 'numpy' },
        'pandas': { si: 'pandas' }, 'matplotlib': { si: 'matplotlib' },
        'seaborn': { si: 'python' }, 'plotly': { si: 'plotly' }, 'scipy': { si: 'scipy' },
        'statsmodels': { si: 'python' }, 'scikit-learn': { i: 'sklearn' },
        'jupyter notebook': { si: 'jupyter' }, 'jupyterlab': { si: 'jupyter' },
        'anaconda': { i: 'anaconda' }, 'data cleaning': { si: 'pandas' },
        'data visualization': { si: 'plotly' }, 'exploratory data analysis': { si: 'pandas' },
        'statistical analysis': { si: 'r' }, 'statistics': { si: 'r' },
        'data analysis': { si: 'pandas' }, 'data analytics': { si: 'googleanalytics' },
        'business intelligence': { si: 'powerbi' }, 'data science': { si: 'jupyter' },
        'data transformation': { si: 'dbt' }, 'feature engineering': { si: 'scikitlearn' },
        'data engineering': { si: 'dbt' },
        'time series analysis': { si: 'python' },

        /* ---- AI & ML ---- */
        'tensorflow': { i: 'tensorflow' }, 'pytorch': { i: 'pytorch' },
        'keras': { si: 'keras' }, 'opencv': { i: 'opencv' },
        'hugging face': { si: 'huggingface' }, 'transformers': { si: 'huggingface' },
        'xgboost': { si: 'xgboost' }, 'lightgbm': { si: 'lightgbm' },
        'catboost': { si: 'catboost' }, 'nltk': { si: 'python' },
        'spacy': { si: 'spacy' }, 'langchain': { si: 'langchain' },
        'llm': { si: 'openai' }, 'generative ai': { si: 'openai' },
        'deep learning': { i: 'pytorch' }, 'machine learning': { si: 'scikitlearn' },
        'natural language processing': { si: 'huggingface' },
        'computer vision': { i: 'opencv' }, 'artificial intelligence': { si: 'openai' },
        'prompt engineering': { si: 'openai' },

        /* ---- Data Engineering ---- */
        'apache spark': { si: 'apachespark' }, 'pyspark': { si: 'apachespark' },
        'apache kafka': { i: 'kafka' }, 'airflow': { si: 'apacheairflow' },
        'databricks': { si: 'databricks' }, 'snowflake': { si: 'snowflake' },
        'dbt': { si: 'dbt' }, 'etl': { si: 'apacheairflow' },
        'elt': { si: 'apacheairflow' }, 'data warehouse': { si: 'snowflake' },
        'data lake': { si: 'amazons3' }, 'big data': { si: 'apachehadoop' },
        'hadoop': { si: 'apachehadoop' }, 'hive': { si: 'apachehive' },
        'pig': { si: 'apachehadoop' },

        /* ---- Mobile ---- */
        'android': { i: 'androidstudio' }, 'android studio': { i: 'androidstudio' },
        'flutter': { i: 'flutter' }, 'react native': { i: 'react' },
        'ios': { i: 'apple' }, 'xcode': { i: 'apple' }, 'ionic': { si: 'ionic' },

        /* ---- Security ---- */
        'cybersecurity': { si: 'securityscorecard' }, 'network security': { si: 'cisco' },
        'cryptography': { si: 'letsencrypt' }, 'ethical hacking': { i: 'kali' },
        'owasp': { si: 'owasp' }, 'owasp top 10': { si: 'owasp' },
        'burp suite': { si: 'portswigger' }, 'wireshark': { si: 'wireshark' },
        'kali linux': { i: 'kali' }, 'metasploit': { si: 'metasploit' },
        'ssl/tls': { si: 'letsencrypt' },

        /* ---- Testing ---- */
        'pytest': { si: 'pytest' }, 'jest': { i: 'jest' }, 'junit': { si: 'junit5' },
        'selenium': { i: 'selenium' }, 'cypress': { i: 'cypress' },
        'playwright': { si: 'playwright' }, 'vitest': { i: 'vitest' },
        'unit testing': { si: 'jest' }, 'integration testing': { si: 'selenium' },
        'api testing': { i: 'postman' }, 'end-to-end testing': { si: 'cypress' },

        /* ---- Development (concepts) ---- */
        'object oriented programming': { si: 'cplusplus' },
        'data structures': { si: 'thealgorithms' }, 'algorithms': { si: 'thealgorithms' },
        'problem solving': { si: 'leetcode' }, 'software development': { si: 'github' },
        'agile': { si: 'jira' }, 'scrum': { si: 'jira' },
        'sdlc': { si: 'github' }, 'system design': { si: 'diagramsdotnet' },
        'api development': { si: 'fastapi' }, 'microservices': { si: 'kubernetes' },
        'mvc': { si: 'dotnet' }, 'clean architecture': { si: 'github' },

        /* ---- Professional ---- */
        'markdown': { i: 'markdown' }, 'technical writing': { si: 'readthedocs' },
        'documentation': { si: 'readthedocs' }, 'ui/ux': { i: 'figma' },
        'responsive design': { si: 'css3' }, 'debugging': { si: 'bugsnag' },
        'version control': { i: 'git' }, 'database management': { i: 'mysql' },
        'data management': { si: 'databricks' }, 'git': { i: 'git' },
    };

    function skill(name, category, aliases) {
        return { name: name, category: category, aliases: aliases || [] };
    }

    const SKILLS = [
        /* ---------------------------- programming languages -------------- */
        skill('Python', 'Languages', ['python3']),
        skill('JavaScript', 'Languages', ['js', 'ecmascript', 'es6']),
        skill('TypeScript', 'Languages', ['ts']),
        skill('Java', 'Languages', []),
        skill('C', 'Languages', []),
        skill('C++', 'Languages', ['cpp', 'c plus plus']),
        skill('C#', 'Languages', ['csharp', 'c sharp']),
        skill('Go', 'Languages', ['golang']),
        skill('Rust', 'Languages', []),
        skill('PHP', 'Languages', ['php hypertext preprocessor']),
        skill('Ruby', 'Languages', []),
        skill('Swift', 'Languages', []),
        skill('Kotlin', 'Languages', []),
        skill('Dart', 'Languages', []),
        skill('R', 'Languages', ['rlang', 'r programming']),
        skill('MATLAB', 'Languages', ['mat lab']),
        skill('Scala', 'Languages', []),
        skill('Perl', 'Languages', []),
        skill('Lua', 'Languages', []),
        skill('D', 'Languages', []),
        skill('Objective-C', 'Languages', ['objectivec', 'objc']),
        skill('Bash', 'Languages', ['bourne again shell']),
        skill('PowerShell', 'Languages', ['pwsh']),

        /* ---------------------------- frontend ---------------------------- */
        skill('HTML', 'Frontend', ['html5', 'hypertext markup language']),
        skill('CSS', 'Frontend', ['css3', 'cascading style sheets']),
        skill('React', 'Frontend', ['react.js', 'reactjs']),
        skill('Next.js', 'Frontend', ['nextjs', 'next']),
        skill('Vue.js', 'Frontend', ['vue', 'vuejs']),
        skill('Angular', 'Frontend', ['angularjs']),
        skill('Svelte', 'Frontend', ['sveltekit']),
        skill('Astro', 'Frontend', []),
        skill('Tailwind CSS', 'Frontend', ['tailwindcss', 'tailwind']),
        skill('Bootstrap', 'Frontend', []),
        skill('Material UI', 'Frontend', ['mui', 'react material ui']),
        skill('Chakra UI', 'Frontend', ['chakra']),
        skill('jQuery', 'Frontend', ['jquery']),
        skill('Redux', 'Frontend', []),
        skill('Redux Toolkit', 'Frontend', ['rtk']),
        skill('Zustand', 'Frontend', []),
        skill('Vite', 'Frontend', []),
        skill('Webpack', 'Frontend', []),
        skill('Babel', 'Frontend', []),
        skill('Sass', 'Frontend', ['scss']),
        skill('Less', 'Frontend', []),

        /* ---------------------------- backend ----------------------------- */
        skill('Node.js', 'Backend', ['nodejs', 'node']),
        skill('Express.js', 'Backend', ['express', 'expressjs']),
        skill('FastAPI', 'Backend', ['fast api']),
        skill('Django', 'Backend', ['django rest framework', 'drf']),
        skill('Flask', 'Backend', []),
        skill('Spring', 'Backend', []),
        skill('Spring Boot', 'Backend', ['springboot']),
        skill('Laravel', 'Backend', []),
        skill('ASP.NET', 'Backend', ['asp.net core', 'aspnet']),
        skill('.NET', 'Backend', ['dotnet', 'dot net']),
        skill('.NET Core', 'Backend', ['dotnet core']),
        skill('Ruby on Rails', 'Backend', ['rails', 'ror']),
        skill('GraphQL', 'Backend', []),
        skill('REST API', 'Backend', ['restful api', 'restful', 'rest']),
        skill('WebSocket', 'Backend', ['websockets', 'socket programming']),
        skill('JWT', 'Backend', ['json web token', 'jsonwebtoken']),
        skill('OAuth', 'Backend', ['oauth2', 'open authorization']),
        skill('Pydantic', 'Backend', []),
        skill('Uvicorn', 'Backend', []),
        skill('Gunicorn', 'Backend', ['green unicorn']),

        /* ---------------------------- databases --------------------------- */
        skill('SQL', 'Database', ['structured query language']),
        skill('PostgreSQL', 'Database', ['postgres', 'psql']),
        skill('MySQL', 'Database', []),
        skill('SQLite', 'Database', ['sqlite3']),
        skill('MongoDB', 'Database', ['mongo', 'mongodb atlas']),
        skill('Redis', 'Database', []),
        skill('MariaDB', 'Database', []),
        skill('Oracle', 'Database', ['oracle db', 'oracle database']),
        skill('SQL Server', 'Database', ['microsoft sql server', 'mssql']),
        skill('Firebase', 'Database', ['firebase firestore']),
        skill('Supabase', 'Database', []),
        skill('Neo4j', 'Database', ['neo4j database']),
        skill('Cassandra', 'Database', ['apache cassandra']),
        skill('DynamoDB', 'Database', ['dynamo db', 'amazon dynamodb']),
        skill('Firestore', 'Database', ['cloud firestore']),
        skill('Elasticsearch', 'Database', ['elastic search', 'elk stack']),
        skill('PL/SQL', 'Database', ['plsql', 'oracle pl/sql']),

        /* ---------------------------- cloud ------------------------------- */
        skill('AWS', 'Cloud', ['amazon web services']),
        skill('Amazon EC2', 'Cloud', ['ec2']),
        skill('Amazon S3', 'Cloud', ['s3']),
        skill('AWS Lambda', 'Cloud', ['lambda']),
        skill('Azure', 'Cloud', ['microsoft azure']),
        skill('Google Cloud', 'Cloud', ['gcp', 'google cloud platform']),
        skill('Vercel', 'Cloud', []),
        skill('Netlify', 'Cloud', []),
        skill('Render', 'Cloud', ['render.com']),
        skill('Railway', 'Cloud', ['railway.app']),
        skill('Heroku', 'Cloud', []),
        skill('DigitalOcean', 'Cloud', ['digital ocean', 'do']),

        /* ---------------------------- devops ------------------------------ */
        skill('Docker', 'DevOps', ['docker compose']),
        skill('Kubernetes', 'DevOps', ['k8s']),
        skill('Jenkins', 'DevOps', []),
        skill('GitHub Actions', 'DevOps', ['gh actions', 'github action']),
        skill('GitLab CI/CD', 'DevOps', ['gitlab ci', 'gitlab cd', 'gitlab cicd']),
        skill('CI/CD', 'DevOps', ['continuous integration', 'continuous delivery', 'cicd']),
        skill('Terraform', 'DevOps', ['iac', 'infrastructure as code']),
        skill('Ansible', 'DevOps', []),
        skill('Nginx', 'DevOps', ['engine x']),
        skill('Apache', 'DevOps', ['apache http server', 'apache httpd']),
        skill('Prometheus', 'DevOps', []),
        skill('Grafana', 'DevOps', []),
        skill('Helm', 'DevOps', ['helm chart', 'kubernetes helm']),
        skill('ArgoCD', 'DevOps', ['argo cd', 'argo workflows']),
        skill('Linux', 'DevOps', []),
        skill('Ubuntu', 'DevOps', []),
        skill('Debian', 'DevOps', []),
        skill('Shell Scripting', 'DevOps', ['shell', 'sh', 'scripting']),

        /* ---------------------------- tools + version control ------------- */
        skill('Git', 'Tools', ['git cli']),
        skill('GitHub', 'Tools', []),
        skill('GitLab', 'Tools', []),
        skill('Bitbucket', 'Tools', []),
        skill('GitHub Pages', 'Tools', []),
        skill('VS Code', 'Tools', ['visual studio code', 'vscode']),
        skill('Visual Studio', 'Tools', []),
        skill('PyCharm', 'Tools', []),
        skill('IntelliJ IDEA', 'Tools', ['intellij', 'intellij idea']),
        skill('Eclipse', 'Tools', []),
        skill('Jupyter', 'Tools', []),
        skill('Postman', 'Tools', []),
        skill('Insomnia', 'Tools', []),
        skill('Swagger', 'Tools', ['swagger ui', 'openapi']),
        skill('Figma', 'Tools', []),
        skill('Canva', 'Tools', []),
        skill('Cursor', 'Tools', ['cursor ide']),
        skill('Docker Desktop', 'Tools', []),
        skill('npm', 'Tools', ['node package manager']),
        skill('yarn', 'Tools', ['yarnpkg']),
        skill('pnpm', 'Tools', []),
        skill('pip', 'Tools', ['pip3']),
        skill('Conda', 'Tools', ['conda forge']),
        skill('Vim', 'Tools', ['vi']),

        /* ---------------------------- data analytics ---------------------- */
        skill('Excel', 'Data Analytics', ['ms excel', 'spreadsheet']),
        skill('Microsoft Excel', 'Data Analytics', ['msexcel']),
        skill('Advanced Excel', 'Data Analytics', []),
        skill('Power Query', 'Data Analytics', ['powerquery', 'excel power query']),
        skill('Power Pivot', 'Data Analytics', ['powerpivot', 'excel power pivot']),
        skill('VBA', 'Data Analytics', ['visual basic for applications', 'excel vba']),
        skill('Power BI', 'Data Analytics', ['powerbi', 'microsoft power bi', 'bi']),
        skill('Tableau', 'Data Analytics', []),
        skill('Looker', 'Data Analytics', ['google looker']),
        skill('Looker Studio', 'Data Analytics', ['google data studio', 'lookerstudio']),
        skill('Qlik Sense', 'Data Analytics', ['qliksense', 'qlik']),
        skill('QlikView', 'Data Analytics', ['qlikview']),
        skill('Python for Data Analysis', 'Data Analytics', ['python data analysis']),
        skill('NumPy', 'Data Analytics', ['numpy']),
        skill('Pandas', 'Data Analytics', ['python pandas']),
        skill('Matplotlib', 'Data Analytics', []),
        skill('Seaborn', 'Data Analytics', []),
        skill('Plotly', 'Data Analytics', ['plotly.py', 'plotly express']),
        skill('SciPy', 'Data Analytics', ['scipy']),
        skill('Statsmodels', 'Data Analytics', []),
        skill('Scikit-learn', 'Data Analytics', ['sklearn', 'scikit learn']),
        skill('Jupyter Notebook', 'Data Analytics', ['jupyter notebook']),
        skill('JupyterLab', 'Data Analytics', ['jupyter lab']),
        skill('Anaconda', 'Data Analytics', []),
        skill('Data Cleaning', 'Data Analytics', ['data wrangling', 'data cleaning techniques']),
        skill('Data Visualization', 'Data Analytics', ['data viz', 'dataviz', 'data visualisation']),
        skill('Exploratory Data Analysis', 'Data Analytics', ['eda']),
        skill('Statistical Analysis', 'Data Analytics', ['hypothesis testing']),
        skill('Statistics', 'Data Analytics', ['statistical inference']),
        skill('Data Analysis', 'Data Analytics', []),
        skill('Data Analytics', 'Data Analytics', ['analytics']),
        skill('Business Intelligence', 'Data Analytics', ['bi reporting', 'bi tools']),
        skill('Data Science', 'Data Analytics', ['datascience']),
        skill('Data Transformation', 'Data Analytics', []),
        skill('Data Engineering', 'Data Engineering', ['data engineer', 'data pipelines']),
        skill('Feature Engineering', 'Data Analytics', []),
        skill('Time Series Analysis', 'Data Analytics', ['time series', 'forecasting']),

        /* ---------------------------- machine learning / ai --------------- */
        skill('TensorFlow', 'AI & ML', ['tf']),
        skill('PyTorch', 'AI & ML', ['torch']),
        skill('Keras', 'AI & ML', []),
        skill('OpenCV', 'AI & ML', ['opencv']),
        skill('Hugging Face', 'AI & ML', ['huggingface', 'hf', 'transformers hub']),
        skill('Transformers', 'AI & ML', ['hugging face transformers']),
        skill('XGBoost', 'AI & ML', ['xg boost', 'extreme gradient boosting']),
        skill('LightGBM', 'AI & ML', ['light gbm', 'lightgbm']),
        skill('CatBoost', 'AI & ML', []),
        skill('NLTK', 'AI & ML', ['natural language toolkit']),
        skill('spaCy', 'AI & ML', ['spacy']),
        skill('LangChain', 'AI & ML', ['lang chain']),
        skill('LLM', 'AI & ML', ['large language model', 'large language models']),
        skill('Generative AI', 'AI & ML', ['genai', 'gen ai']),
        skill('Deep Learning', 'AI & ML', ['neural networks']),
        skill('Machine Learning', 'AI & ML', ['ml', 'machinelearning']),
        skill('Natural Language Processing', 'AI & ML', ['nlp']),
        skill('Computer Vision', 'AI & ML', ['cv']),
        skill('Artificial Intelligence', 'AI & ML', ['ai']),
        skill('Prompt Engineering', 'AI & ML', ['prompting', 'prompt design']),

        /* ---------------------------- data engineering -------------------- */
        skill('Apache Spark', 'Data Engineering', ['spark']),
        skill('PySpark', 'Data Engineering', ['py spark']),
        skill('Apache Kafka', 'Data Engineering', ['kafka']),
        skill('Airflow', 'Data Engineering', ['apache airflow']),
        skill('Databricks', 'Data Engineering', []),
        skill('Snowflake', 'Data Engineering', ['snowflake data cloud']),
        skill('dbt', 'Data Engineering', ['data build tool', 'dbt core']),
        skill('ETL', 'Data Engineering', ['extract transform load', 'etl pipeline']),
        skill('ELT', 'Data Engineering', ['extract load transform']),
        skill('Data Warehouse', 'Data Engineering', ['datawarehousing', 'warehouse']),
        skill('Data Lake', 'Data Engineering', ['datalake']),
        skill('Big Data', 'Data Engineering', ['bigdata']),
        skill('Hadoop', 'Data Engineering', ['apache hadoop', 'hdfs']),
        skill('Hive', 'Data Engineering', ['apache hive']),
        skill('Pig', 'Data Engineering', ['apache pig']),

        /* ---------------------------- mobile ------------------------------ */
        skill('Android', 'Mobile', ['android development']),
        skill('Android Studio', 'Mobile', ['androidstudio']),
        skill('Flutter', 'Mobile', ['flutter dart']),
        skill('React Native', 'Mobile', ['reactnative', 'react-native']),
        skill('iOS', 'Mobile', ['ios development', 'iphone']),
        skill('Xcode', 'Mobile', []),
        skill('Ionic', 'Mobile', ['ionic framework']),

        /* ---------------------------- security ---------------------------- */
        skill('Cybersecurity', 'Security', ['cyber security', 'infosec', 'information security']),
        skill('Network Security', 'Security', []),
        skill('Cryptography', 'Security', ['crypto', 'encryption']),
        skill('Ethical Hacking', 'Security', ['ethical hacker', 'penetration testing', 'pentest', 'red teaming']),
        skill('OWASP', 'Security', ['owasp foundation']),
        skill('OWASP Top 10', 'Security', ['owasp top10', 'owasp 10']),
        skill('Burp Suite', 'Security', ['burpsuite', 'burp']),
        skill('Wireshark', 'Security', []),
        skill('Kali Linux', 'Security', ['kali']),
        skill('Metasploit', 'Security', ['metasploit framework']),
        skill('SSL/TLS', 'Security', ['ssl', 'tls', 'https']),

        /* ---------------------------- testing ----------------------------- */
        skill('PyTest', 'Testing', ['pytest', 'py test']),
        skill('Jest', 'Testing', ['jestjs']),
        skill('JUnit', 'Testing', []),
        skill('Selenium', 'Testing', ['selenium webdriver']),
        skill('Cypress', 'Testing', ['cypress.io']),
        skill('Playwright', 'Testing', ['playwright testing']),
        skill('Unit Testing', 'Testing', ['unit test', 'unit tests']),
        skill('Integration Testing', 'Testing', ['integration test', 'integration tests']),
        skill('API Testing', 'Testing', ['api tests', 'rest api testing']),
        skill('End-to-End Testing', 'Testing', ['e2e', 'end to end testing', 'e2e testing']),

        /* ---------------------------- development skills ------------------ */
        skill('Object Oriented Programming', 'Development', ['oop', 'object oriented programming concepts', 'object oriented design']),
        skill('Data Structures', 'Development', ['ds', 'data structure']),
        skill('Algorithms', 'Development', ['algorithm', 'dsa']),
        skill('Problem Solving', 'Development', ['problem solving skills']),
        skill('Software Development', 'Development', ['software engineering']),
        skill('Agile', 'Development', ['agile methodology', 'agile practices']),
        skill('Scrum', 'Development', ['scrum master']),
        skill('SDLC', 'Development', ['software development life cycle']),
        skill('System Design', 'Development', ['system architecture', 'high level design', 'hld']),
        skill('API Development', 'Development', ['api design']),
        skill('Microservices', 'Development', ['microservices architecture', 'microservice']),
        skill('MVC', 'Development', ['model view controller']),
        skill('Clean Architecture', 'Development', ['clean code', 'solid principles']),

        /* ---------------------------- professional skills ----------------- */
        skill('Markdown', 'Professional', ['md', 'github flavored markdown', 'gfm']),
        skill('Technical Writing', 'Professional', ['tech writing']),
        skill('Documentation', 'Professional', ['docs', 'technical documentation']),
        skill('UI/UX', 'Professional', ['ui ux', 'ui', 'ux', 'user interface', 'ux design']),
        skill('Responsive Design', 'Professional', ['responsive web design', 'responsive']),
        skill('Debugging', 'Professional', ['debug', 'troubleshooting']),
        skill('Version Control', 'Professional', ['vcs', 'version control systems']),
        skill('Database Management', 'Professional', ['db management', 'database administration']),
        skill('Data Management', 'Professional', ['data governance']),
    ];

    /* ---------------------------------------------------------------- build */
    const byKey = Object.create(null);
    const byCategory = Object.create(null);

    CATEGORIES.forEach(function (c) { if (c.id !== 'all') byCategory[c.id] = []; });

    SKILLS.forEach(function (s) {
        s.key = s.name.toLowerCase();
        s.squashed = s.key.replace(/[^a-z0-9]/g, '');
        if (!byKey[s.key]) byKey[s.key] = s;
        if (!byCategory[s.category]) byCategory[s.category] = [];
        byCategory[s.category].push(s);
    });

    const ORDER = CATEGORIES.filter(function (c) { return c.id !== 'all'; })
        .map(function (c) { return c.id; });

    function squash(value) {
        return String(value == null ? '' : value).toLowerCase()
            .replace(/[^a-z0-9]/g, '');
    }

    function unique(list) {
        const seen = Object.create(null);
        const out = [];
        list.forEach(function (item) {
            if (!item || !item.name) return;
            const k = String(item.name).toLowerCase();
            if (seen[k]) return;
            seen[k] = 1;
            out.push(item);
        });
        return out;
    }

    /* Full-library search. Ignores the active category tab so a skill from
       another category still surfaces, matches name + aliases, and de-dupes. */
    function search(query, extra) {
        const q = String(query == null ? '' : query).trim().toLowerCase();
        if (!q) return [];
        const sq = squash(q);
        const pool = extra && extra.length ? SKILLS.concat(extra) : SKILLS;
        const hits = pool.filter(function (s) {
            if (s.name.toLowerCase().indexOf(q) !== -1) return true;
            const aliases = s.aliases || [];
            for (let i = 0; i < aliases.length; i++) {
                if (String(aliases[i]).toLowerCase().indexOf(q) !== -1) return true;
            }
            /* compact spelling, e.g. "power-bi" -> "powerbi" */
            return sq.length >= 3 && s.squashed && s.squashed.indexOf(sq) !== -1;
        });
        return unique(hits);
    }

    function groupByCategory(items) {
        const groups = [];
        ORDER.forEach(function (id) {
            const found = items.filter(function (i) { return i.category === id; });
            if (found.length) {
                const meta = CATEGORIES.find(function (c) { return c.id === id; });
                groups.push({ id: id, label: meta ? meta.label : id, items: found });
            }
        });
        const rest = items.filter(function (i) { return ORDER.indexOf(i.category) === -1; });
        if (rest.length) groups.push({ id: 'Custom', label: 'Custom', items: rest });
        return groups;
    }

    /* Normal browsing: one tab (or "all"), built-in skills plus any custom
       skills the user has selected. */
    function browse(filterId, extra) {
        const pool = extra && extra.length ? SKILLS.concat(extra) : SKILLS;
        const filtered = (!filterId || filterId === 'all')
            ? pool
            : pool.filter(function (i) { return i.category === filterId; });
        return groupByCategory(filtered);
    }

    function has(name) {
        return !!byKey[String(name == null ? '' : name).toLowerCase()];
    }

    function categoryOf(name) {
        const found = byKey[String(name == null ? '' : name).toLowerCase()];
        if (found) return found.category;
        const wanted = String(name == null ? '' : name).toLowerCase();
        for (let i = 0; i < SKILLS.length; i++) {
            const aliases = SKILLS[i].aliases || [];
            for (let a = 0; a < aliases.length; a++) {
                if (String(aliases[a]).toLowerCase() === wanted) return SKILLS[i].category;
            }
        }
        return null;
    }

    function colorOf(name) {
        const found = COLORS[String(name == null ? '' : name)];
        if (found) return found;
        const key = String(name == null ? '' : name).toLowerCase();
        const keys = Object.keys(COLORS);
        for (let i = 0; i < keys.length; i++) {
            if (keys[i].toLowerCase() === key) return COLORS[keys[i]];
        }
        return null;
    }

    /* The logo descriptor for a skill, or null when the name is unknown.
       Lookup is case-insensitive and also tries the same compaction the
       search box uses ("React.js" -> "react"), so a skill selected by alias
       still resolves to its logo. */
    function logoOf(name) {
        if (name == null) return null;
        const key = String(name).toLowerCase().trim();
        if (SKILL_LOGOS[key]) return SKILL_LOGOS[key];
        const raw = String(name);
        const direct = COLORS[raw];
        if (direct) return SKILL_LOGOS[key] || null;
        const squashed = squash(key);
        const keys = Object.keys(SKILL_LOGOS);
        for (let i = 0; i < keys.length; i++) {
            if (keys[i] === key) return SKILL_LOGOS[keys[i]];
            if (squashed && squash(keys[i]) === squashed) return SKILL_LOGOS[keys[i]];
        }
        return null;
    }

    function skillsIn(id) {
        if (!id || id === 'all') return SKILLS.slice();
        return (byCategory[id] || []).slice();
    }

    function names() {
        return SKILLS.map(function (s) { return s.name; });
    }

    function toCatalog() {
        const catalog = {};
        ORDER.forEach(function (id) {
            catalog[id] = (byCategory[id] || []).map(function (s) { return s.name; });
        });
        return catalog;
    }

    global.TechLibrary = {
        CATEGORIES: CATEGORIES,
        SKILLS: SKILLS,
        COLORS: COLORS,
        SKILL_LOGOS: SKILL_LOGOS,
        search: search,
        browse: browse,
        groupByCategory: groupByCategory,
        skillsIn: skillsIn,
        has: has,
        categoryOf: categoryOf,
        colorOf: colorOf,
        logoOf: logoOf,
        names: names,
        toCatalog: toCatalog,
    };
})(typeof window !== 'undefined' ? window : this);
