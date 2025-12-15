// ====== 全局常數與設定 ======

const SCALE_FACTOR = 1.7;     
const SYAORAN_SCALE_FACTOR = 1.5; 
const YUE_SCALE_FACTOR = 1.8;   
const ANIMATION_SPEED = 5;    
const MOVE_SPEED = 3;         
const Y_OFFSET_DOWN = 100;    // 人物 Y 軸向下偏移量 
const MAX_QUIZ_ROUNDS = 2;    // 總共的問答回合數

// *** 互動設定與狀態機 ***
const INTERACTION_DISTANCE = 150; 
const PROMPT_IDLE = "你好！我想問你幾個問題"; // 僅在首次靠近時使用
const PROMPT_DONE = "我問完了，謝謝你的回答！"; // 結束語
const INPUT_BOX_WIDTH = 250; 
const INPUT_BOX_HEIGHT = 30; 
const QUIZ_START_DELAY = 1500; // 首次靠近的自動出題延遲時間 (1.5 秒)
const NEXT_ROUND_DELAY = 3000; // 答對後到下一回合的延遲時間 (3 秒)
const INCORRECT_RETRY_DELAY = 3500; // 答錯後重新作答的延遲時間 (3.5 秒)

// *** 狀態機與回合追蹤 ***
let interactionState = 'IDLE'; 
let quizRound = 0;              
let userQuestion = "";        
let syaoranAnswer = "";       
let isWaitingForAI = false;   
let currentQuestion = null;   

// 圖片/動畫/角色實例/HTML 元素
let inputElement; 
let backgroundImage;
const WALK_FRAME_COUNT = 6;      
const JUMP_FRAME_COUNT = 3;      
const WAVE_FRAME_COUNT = 5;      
const SYAORAN_WALK_COUNT = 6;
const YUE_WALK_COUNT = 3;       

let syaoranWalkFrames = []; 
let sakuraWalkFrames = [];
let sakuraJumpFrames = [];
let sakuraWaveFrames = [];
let yueWalkFrames = [];         

let sakura;
let syaoran;
let yue;                       

// ====== 角色類別 (Character Class) - 保持不變 ======
class Character {
    constructor(x, y, walkFrames, jumpFrames, waveFrames, name) {
        this.x = x; this.y = y; this.walkFrames = walkFrames;
        this.jumpFrames = jumpFrames; this.waveFrames = waveFrames;
        this.currentFrameIndex = 0; this.facingDirection = 1; 
        this.name = name; this.currentAnimation = 'walk'; 
        this.scale = SCALE_FACTOR; 
    }
    handleInput() { 
        if (interactionState === 'TYPING' || interactionState === 'WAITING_ANSWER') return false; 
        
        let moved = false;
        let newX = this.x;
        let newY = this.y;
        const isWaving = this.currentAnimation === 'wave';
        
        const isMovingLeft = keyIsDown(LEFT_ARROW);
        const isMovingRight = keyIsDown(RIGHT_ARROW);
        const isMovingUp = keyIsDown(UP_ARROW);
        const isMovingDown = keyIsDown(DOWN_ARROW);
        
        if (!isWaving) {
            if (isMovingLeft) {
                newX -= MOVE_SPEED;
                this.facingDirection = -1; moved = true;
            }
            if (isMovingRight) {
                newX += MOVE_SPEED;
                this.facingDirection = 1;  moved = true;
            }
            if (isMovingUp) { newY -= MOVE_SPEED; moved = true; }
            if (isMovingDown) { newY += MOVE_SPEED; moved = true; }
        }

        if (!isWaving) {
            if (isMovingUp || isMovingDown) {
                this.currentAnimation = 'jump';
                if (this.currentFrameIndex >= JUMP_FRAME_COUNT) this.currentFrameIndex = 0;
            } else if (isMovingLeft || isMovingRight) {
                this.currentAnimation = 'walk';
                if (this.currentFrameIndex >= WALK_FRAME_COUNT) this.currentFrameIndex = 0;
            } else {
                this.currentAnimation = 'walk';
                this.currentFrameIndex = 0; 
            }
        }
        
        this.checkBounds(newX, newY);
        return moved;
    }
    checkBounds(newX, newY) {
        let currentFramesArray;
        if (this.currentAnimation === 'jump') currentFramesArray = this.jumpFrames;
        else if (this.currentAnimation === 'wave') currentFramesArray = this.waveFrames;
        else currentFramesArray = this.walkFrames;

        let tempFrame = currentFramesArray[this.currentFrameIndex] || this.walkFrames[0];
        if (!tempFrame) return;

        let currentFrameActualWidth = tempFrame.width * this.scale;
        let currentFrameActualHeight = tempFrame.height * this.scale;

        const halfW = currentFrameActualWidth / 2;
        const halfH = currentFrameActualHeight / 2;

        if (newX >= halfW && newX <= width - halfW) this.x = newX;
        if (newY >= halfH && newY <= height - halfH) this.y = newY;
    }

    updateAnimation(isMoving) {
        if (frameCount % ANIMATION_SPEED !== 0) return;

        let currentFrameCount;
        if (this.currentAnimation === 'jump') currentFrameCount = JUMP_FRAME_COUNT;
        else if (this.currentAnimation === 'wave') currentFrameCount = WAVE_FRAME_COUNT;
        else currentFrameCount = WALK_FRAME_COUNT;

        if (this.currentAnimation === 'wave') {
            if (this.currentFrameIndex < currentFrameCount - 1) this.currentFrameIndex++;
            else { this.currentAnimation = 'walk'; this.currentAnimation = 'walk'; this.currentFrameIndex = 0; }
        } 
        else if (isMoving) {
            this.currentFrameIndex = (this.currentFrameIndex + 1) % currentFrameCount;
        }
    }

    display() {
        let currentFramesArray;
        if (this.currentAnimation === 'jump') currentFramesArray = this.jumpFrames;
        else if (this.currentAnimation === 'wave') currentFramesArray = this.waveFrames;
        else currentFramesArray = this.walkFrames;

        let actualFrameToDraw = currentFramesArray[this.currentFrameIndex] || this.walkFrames[0];
        if (!actualFrameToDraw) return;

        push();
        translate(this.x, this.y);
        scale(this.facingDirection, 1);
        
        image(
            actualFrameToDraw,      
            0, 0,                   
            actualFrameToDraw.width * this.scale, 
            actualFrameToDraw.height * this.scale
        );
        pop();
    }
}
// ------------------------------------------------------------------

// ====== 遊戲邏輯函數 ======

/**
 * generateQuestion(): 模擬 CSV 抽題，亂數生成個位數相加題目。
 */
function generateQuestion() {
    const num1 = floor(random(1, 10)); 
    const num2 = floor(random(1, 10)); 
    const answer = num1 + num2;

    const questionText = `[問題 ${quizRound + 1}/${MAX_QUIZ_ROUNDS}] ${num1} + ${num2} 等於多少呢？`;
    
    return {
        q: questionText,
        a: answer,
        correctFeedback: `太棒了！${num1} + ${num2} = ${answer}，你完全正確！`,
        incorrectFeedback: `喔...答案不對喔。請再仔細算算看。`,
        hint: `提示：兩個數都不到 10。`,
    };
}


/**
 * startQuizRoundAuto(): 自動啟動新一回合的問答流程。
 */
function startQuizRoundAuto() {
    // 只有在 PROMPT 狀態才能開始新回合 (首次觸發需要 PROMPT 狀態)
    if (interactionState !== 'PROMPT' && quizRound === 0) return; 
    if (quizRound >= MAX_QUIZ_ROUNDS) return;
    
    currentQuestion = generateQuestion();
    syaoranAnswer = currentQuestion.q;
    interactionState = 'WAITING_ANSWER'; // 直接進入等待回答狀態

    // 立即顯示輸入框並定位
    inputElement.style('visibility', 'visible');
    const sakuraBubbleCenterY = sakura.y - 100;
    
    // 將輸入框定位在 Sakura 左側
    inputElement.position(
        sakura.x - INPUT_BOX_WIDTH - 20, 
        sakuraBubbleCenterY - INPUT_BOX_HEIGHT / 2 - 5 
    );
    inputElement.elt.focus(); 
}

/**
 * retryQuizRound(): 答錯後，重新彈出輸入框詢問同一道題目。
 */
function retryQuizRound() {
    // 恢復狀態到等待回答，並重新彈出輸入框
    interactionState = 'WAITING_ANSWER'; 
    syaoranAnswer = currentQuestion.q; // 重新顯示題目
    
    // 立即顯示輸入框並定位
    inputElement.style('visibility', 'visible');
    const sakuraBubbleCenterY = sakura.y - 100;
    
    inputElement.position(
        sakura.x - INPUT_BOX_WIDTH - 20, 
        sakuraBubbleCenterY - INPUT_BOX_HEIGHT / 2 - 5 
    );
    inputElement.elt.focus(); 
}


/**
 * checkAnswer(input): 檢查玩家輸入的答案是否正確，並處理回合結束。
 */
function checkAnswer(input) {
    if (!currentQuestion) return false;
    
    const playerAnswer = parseInt(input.trim());
    
    let isCorrect = false;

    if (!isNaN(playerAnswer) && playerAnswer === currentQuestion.a) {
        // *** 答對邏輯 ***
        syaoranAnswer = currentQuestion.correctFeedback;
        interactionState = 'CORRECT';
        isCorrect = true;
        quizRound++; // 答對才推進回合數

    } else {
        // *** 答錯邏輯 ***
        syaoranAnswer = currentQuestion.incorrectFeedback + "\n" + currentQuestion.hint; 
        interactionState = 'INCORRECT';
        // 答錯不推進回合數 (quizRound 保持不變)
    }

    // 處理延遲和下一步動作
    const delay = isCorrect ? NEXT_ROUND_DELAY : INCORRECT_RETRY_DELAY;
    
    setTimeout(() => {
        if (isCorrect) {
            if (quizRound >= MAX_QUIZ_ROUNDS) {
                // 結束對話流程
                interactionState = 'DONE';
                syaoranAnswer = PROMPT_DONE;
            } else {
                // *** 修正: 答對且還有問題時，直接呼叫 startQuizRoundAuto 銜接下一題 (跳過 PROMPT_IDLE) ***
                startQuizRoundAuto(); 
            }
        } else {
            // 答錯: 延遲後重新詢問同一道題
            retryQuizRound();
        }
    }, delay); 
}


// ====== P5.js 核心函數 ======

function preload() {
    backgroundImage = loadImage('backgrounds.png', 
        () => console.log("背景圖載入成功!"),
        (err) => {
            console.error("背景圖載入失敗。請檢查路徑 'backgrounds.png' 是否正確。", err);
        }
    ); 
    
    for (let i = 0; i < WALK_FRAME_COUNT; i++) {
        sakuraWalkFrames[i] = loadImage(`sakura/sakura.walk/${i}.png`);
        if (i < JUMP_FRAME_COUNT) {
            sakuraJumpFrames[i] = loadImage(`sakura/sakura.jump/${i}.png`);
        }
        if (i < WAVE_FRAME_COUNT) {
            sakuraWaveFrames[i] = loadImage(`sakura/sakura.wave/${i}.png`);
        }
    }

    for (let i = 0; i < SYAORAN_WALK_COUNT; i++) {
        syaoranWalkFrames[i] = loadImage(`syaoran/syaoran.walk/${i}.png`);
    }

    for (let i = 0; i < YUE_WALK_COUNT; i++) {
        yueWalkFrames[i] = loadImage(`yue/yue.walk/${i}.png`);
    }
}

function setup() {
    createCanvas(windowWidth, windowHeight);
    background('#fefae0'); 
    
    document.getElementsByTagName('canvas')[0].style.position = 'fixed';
    document.getElementsByTagName('canvas')[0].style.top = '0';
    document.getElementsByTagName('canvas')[0].style.left = '0';
    
    imageMode(CENTER); 
    frameRate(60); 

    const yPosition = height / 2 + Y_OFFSET_DOWN; // 所有主要角色共用的 Y 軸基準

    sakura = new Character(
        width * 0.3, yPosition, 
        sakuraWalkFrames, sakuraJumpFrames, sakuraWaveFrames, 'Sakura'
    );
    
    syaoran = {
        x: width / 2, y: yPosition, 
        frames: syaoranWalkFrames, currentFrameIndex: 0,
        facingDirection: 1, scale: SYAORAN_SCALE_FACTOR, 
    };

    yue = {
        x: width * 0.8, 
        y: yPosition, 
        frames: yueWalkFrames, currentFrameIndex: 0,
        facingDirection: -1, scale: YUE_SCALE_FACTOR,
    };

    // 創建並設定 HTML 輸入框 (Sakura 答題用)
    inputElement = createInput('');
    inputElement.style('position', 'absolute');
    inputElement.style('visibility', 'hidden'); 
    inputElement.style('width', `${INPUT_BOX_WIDTH}px`); 
    inputElement.style('height', `${INPUT_BOX_HEIGHT}px`); 
    inputElement.style('padding', '5px 10px'); 
    inputElement.style('font-size', '16px');
    inputElement.style('border-radius', '10px');
    inputElement.style('border', '2px solid #ff4500'); 
    inputElement.style('background-color', '#fff8e1');
    inputElement.input(updateUserQuestion);
    
    syaoranAnswer = PROMPT_IDLE; // 初始化 Syaoran 的閒置對話
}

function updateUserQuestion() {
    userQuestion = inputElement.value();
}

/**
 * handleInputSubmit(): 處理 Enter 鍵提交答案
 */
function handleInputSubmit() {
    if (inputElement.value().trim().length > 0) {
        if (interactionState === 'WAITING_ANSWER') {
            checkAnswer(inputElement.value());
            inputElement.style('visibility', 'hidden'); 
            inputElement.value('');
            userQuestion = "";
            return true;
        } 
    }
    return false;
}


function keyPressed() {
    if (keyCode === ENTER || keyCode === RETURN) {
        handleInputSubmit();
        return false; 
    }
    if (keyCode === 32) { 
        sakura.currentAnimation = 'wave';
        sakura.currentFrameIndex = 0;
        if (interactionState === 'TYPING' || interactionState === 'WAITING_ANSWER') return false; 
    }
    // ESC 鍵: 僅在等待回答時隱藏輸入框，並回到提示狀態
    if (keyCode === ESCAPE && (interactionState === 'TYPING' || interactionState === 'WAITING_ANSWER')) {
        inputElement.style('visibility', 'hidden');
        interactionState = 'PROMPT';
        syaoranAnswer = PROMPT_IDLE;
        return false;
    }
}


/**
 * handleInteraction(): 處理 Sakura 與 Syaoran 的距離互動 (自動出題)
 */
function handleInteraction() {
    let d = dist(sakura.x, sakura.y, syaoran.x, syaoran.y);
    
    const isClose = d < INTERACTION_DISTANCE;
    const isQuizFinished = quizRound >= MAX_QUIZ_ROUNDS;

    if (isClose) {
        if (interactionState === 'IDLE' || interactionState === 'DONE') {
            // 玩家靠近後，重置回合數並顯示 PROMPT
            interactionState = 'PROMPT';
            syaoranAnswer = PROMPT_IDLE; // 僅在首次接觸時顯示歡迎語
            quizRound = 0; 
            
            // 第一次靠近時，延遲 QUIZ_START_DELAY 後自動開始出第一道題
            setTimeout(startQuizRoundAuto, QUIZ_START_DELAY); 
        }
        
        // 確保 Syaoran 面向 Sakura
        syaoran.facingDirection = (sakura.x > syaoran.x) ? 1 : -1;
    } else {
        // 遠離時：重置所有狀態
        if (interactionState !== 'IDLE') {
            interactionState = 'IDLE';
            userQuestion = "";
            syaoranAnswer = "";
            isWaitingForAI = false;
            currentQuestion = null;
            syaoran.facingDirection = 1; 
            
            inputElement.style('visibility', 'hidden');
            inputElement.value('');
        }
    }
}


/**
 * drawDialogue(): 繪製所有狀態下的對話泡泡
 */
function drawDialogue() {
    if (interactionState === 'IDLE') return;

    let textToDisplay = syaoranAnswer;
    
    // --- 繪製 Syaoran 的泡泡 ---
    push();
    textSize(16);
    const PADDING = 20;
    
    let lines = textToDisplay.split('\n');
    let maxTextW = 0;
    for (let line of lines) {
        maxTextW = max(maxTextW, textWidth(line));
    }
    
    let bubbleW = maxTextW + PADDING * 2;
    let bubbleH = 40 + (lines.length - 1) * 20; 

    let bubbleX = syaoran.x;
    let bubbleY = syaoran.y - 120; 

    rectMode(CENTER);
    textAlign(CENTER, CENTER);

    // 設定樣式
    if (interactionState === 'CORRECT') {
        fill('#81c784'); // 答對：綠色
        stroke('#388e3c');
    } else if (interactionState === 'INCORRECT') {
        fill('#ff8a65'); // 答錯：紅色
        stroke('#e64a19');
    } else if (interactionState === 'DONE') {
        fill('#bbdefb'); // 結束：淺藍色
        stroke('#1565c0');
    } else {
        fill('#f4a261'); // 預設/問題/提示：橘色
        stroke('#264653');
    }

    strokeWeight(2);

    // 繪製氣泡背景 (圓角矩形)
    rect(bubbleX, bubbleY, bubbleW, bubbleH, 10);
    
    // 繪製氣泡尖角 (三角)
    const triangleSize = 10;
    triangle(
        bubbleX - triangleSize, bubbleY + bubbleH / 2,
        bubbleX + triangleSize, bubbleY + bubbleH / 2,
        bubbleX, bubbleY + bubbleH / 2 + triangleSize
    );

    fill('#264653'); 
    noStroke();
    text(textToDisplay, bubbleX, bubbleY);
    pop();
}

/**
 * drawBackground(): 繪製背景並填充整個視窗 (Cover 模式，嚴格居中與填滿)
 */
function drawBackground() {
    if (!backgroundImage) {
        background('#fefae0'); 
        return;
    }
    
    let imgRatio = backgroundImage.width / backgroundImage.height; 
    let canvasRatio = width / height;
    
    let drawW, drawH;
    
    push();
    imageMode(CENTER); 
    
    if (canvasRatio > imgRatio) {
        drawH = height;
        drawW = drawH * imgRatio; 
    } 
    else {
        drawW = width;
        drawH = drawW / imgRatio; 
    }
    
    image(backgroundImage, width / 2, height / 2, drawW, drawH);
    
    pop();
}


function draw() {
    drawBackground(); 

    handleInteraction();

    // ----------------------------------
    // 處理 Syaoran (NPC - 後景)
    // ----------------------------------
    if (frameCount % ANIMATION_SPEED === 0) {
        syaoran.currentFrameIndex = (syaoran.currentFrameIndex + 1) % SYAORAN_WALK_COUNT;
    }
    
    let syaoranFrame = syaoran.frames[syaoran.currentFrameIndex];
    if (syaoranFrame) {
        push(); 
        translate(syaoran.x, syaoran.y);
        scale(syaoran.facingDirection, 1); 
        
        image(syaoranFrame, 0, 0, syaoranFrame.width * syaoran.scale, syaoranFrame.height * syaoran.scale);
        pop();
    }
    
    // ----------------------------------
    // 處理 Yue (NPC - 獨立動畫)
    // ----------------------------------
    if (frameCount % ANIMATION_SPEED === 0) {
        yue.currentFrameIndex = (yue.currentFrameIndex + 1) % YUE_WALK_COUNT; 
    }
    
    let yueFrame = yue.frames[yue.currentFrameIndex];
    if (yueFrame) {
        push(); 
        translate(yue.x, yue.y);
        scale(yue.facingDirection, 1); 
        image(yueFrame, 0, 0, yueFrame.width * yue.scale, yueFrame.height * yue.scale);
        pop();
    }

    // ----------------------------------
    // 繪製對話泡泡
    // ----------------------------------
    drawDialogue();

    // ----------------------------------
    // 處理 Sakura (玩家 - 前景)
    // ----------------------------------
    
    let sakuraMoving = sakura.handleInput(); 
    sakura.updateAnimation(sakuraMoving); 

    sakura.display();
}

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
    
    const yPosition = height / 2 + Y_OFFSET_DOWN;
    
    if (syaoran) {
        syaoran.x = width / 2;
        syaoran.y = yPosition; 
    }
    if (sakura) {
         sakura.x = width * 0.3;
         sakura.y = yPosition; 
    }

    if (yue) {
        yue.x = width * 0.8;
        yue.y = yPosition; 
    }
    
    // 視窗調整大小時，重新定位輸入框
    if (inputElement && inputElement.style('visibility') === 'visible') {
         const sakuraBubbleCenterY = sakura.y - 100;
         
         // 將輸入框定位在 Sakura 左側
         inputElement.position(
            sakura.x - INPUT_BOX_WIDTH - 20, 
            sakuraBubbleCenterY - INPUT_BOX_HEIGHT / 2 - 5 
         );
    }
}